import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { toCsv } from "@/lib/csv";
import { hasPaidMembership } from "@/lib/membership";
import {
  BADGE_FILTER_IDS,
  crestRank,
  memberHasBadge,
  parseMemberBadgeSignalsMap,
  type MemberBadgeId,
  type MemberBadgeSignals,
} from "@/lib/member-badges";
import { trialEndDate } from "@/lib/trial-access";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertActiveCaller } from "@/lib/active-caller";

const EMPTY_BADGES: MemberBadgeSignals = {
  pod_member: false,
  lifetime_member: false,
  vetted_facilitator: false,
  practice_count: 0,
};

export type AdminMemberListRow = {
  id: string;
  display_name: string | null;
  email: string | null;
  created_at: string;
  badges: MemberBadgeSignals;
};

type StaffReader = {
  rpc: (name: "is_staff", args: { _user_id: string }) => PromiseLike<{ data: boolean | null; error: { message: string } | null }>;
};

/** Server-verified staff gate shared by member insights; admin-only mutations stay separate. */
export async function assertStaffReader(supabase: StaffReader, userId: string, action: string): Promise<void> {
  const { data: isStaff, error } = await supabase.rpc("is_staff", { _user_id: userId });
  if (error) throw new Error("We couldn't verify your staff access. Please try again.");
  if (!isStaff) throw new Error(`Only admins and moderators can ${action}.`);
}

/** Admin-only: permanently delete a member's account. Role is verified as the caller under RLS first. */
export const adminDeleteMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ userId: z.string().uuid() }).parse(value))
  .handler(async ({ data, context }) => {
    await assertActiveCaller(context.supabase);
    if (data.userId === context.userId) throw new Error("You can't delete your own account here.");
    const { data: isAdmin, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (error || !isAdmin) throw new Error("Only admins can delete members.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Block the email from signing up again until an admin unblocks it.
    const found = await supabaseAdmin.auth.admin.getUserById(data.userId);
    const email = found.data.user?.email?.toLowerCase();
    if (email) {
      const block = await supabaseAdmin.from("blocked_emails").upsert({ email, note: "Deleted by admin" });
      if (block.error) throw new Error("Couldn't block this member's email.");
    }
    // Letters block profile removal, so clear the member's sent and received letters first.
    const letters = await supabaseAdmin.from("appreciation_letters").delete().or(`sender_id.eq.${data.userId},recipient_id.eq.${data.userId}`);
    if (letters.error) throw new Error("Couldn't remove this member's letters.");
    const res = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (res.error) throw new Error(`Couldn't delete this member: ${res.error.message}`);
    return { ok: true };
  });

/** Staff read-only: verified membership rows for the listed members, so the Members tab can show payment status. */
export const getAdminMemberStatuses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ userIds: z.array(z.string().uuid()).max(100) }).parse(value))
  .handler(async ({ data, context }) => {
    await assertStaffReader(context.supabase, context.userId, "view member payment status");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: memberships, error: mErr } = await supabaseAdmin
      .from("memberships")
      .select("user_id,kind,active,current_period_end")
      .in("user_id", data.userIds);
    if (mErr) throw new Error("We couldn't read member memberships. Please try again.");
    const byUser: Record<string, { user_id: string; kind: string; active: boolean; current_period_end: string | null }> = {};
    for (const m of memberships ?? []) byUser[m.user_id] = m;
    return byUser;
  });

/** Pure helper: filter by name/email + optional badge, sort badge-first then newest, then paginate. */
export function filterAdminMembers(
  rows: AdminMemberListRow[],
  term: string,
  offset: number,
  limit: number,
  badge: MemberBadgeId | "" = "",
) {
  const t = term.trim().toLowerCase();
  const matched = rows
    .filter((r) => !t || (r.display_name ?? "").toLowerCase().includes(t) || (r.email ?? "").toLowerCase().includes(t))
    .filter((r) => !badge || memberHasBadge(r.badges, badge))
    .sort((a, b) => {
      const rankDiff = crestRank(a.badges) - crestRank(b.badges);
      if (rankDiff !== 0) return rankDiff;
      const createdDiff = Date.parse(b.created_at) - Date.parse(a.created_at);
      if (createdDiff !== 0) return createdDiff;
      return b.id.localeCompare(a.id);
    });
  return { page: matched.slice(offset, offset + limit), total: matched.length };
}

type AuthUserContact = { id: string; email?: string | null; phone?: string | null; user_metadata?: unknown };
type AuthClient = {
  auth: {
    admin: {
      listUsers: (options: { page: number; perPage: number }) => Promise<{
        data: { users: AuthUserContact[] };
        error: { message: string } | null;
      }>;
    };
  };
};

async function readAuthUsers(client: AuthClient): Promise<AuthUserContact[]> {
  const users: AuthUserContact[] = [];
  for (let page = 1; ; page++) {
    const res = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (res.error) throw new Error("We couldn't read member contact details.");
    users.push(...res.data.users);
    if (res.data.users.length < 1000) return users;
  }
}

/** Use only contact details already stored on the auth account; no new phone collection is implied. */
export function authContactPhone(user: { phone?: string | null; user_metadata?: unknown }): string {
  const metadata = user.user_metadata && typeof user.user_metadata === "object" && !Array.isArray(user.user_metadata)
    ? user.user_metadata as Record<string, unknown>
    : {};
  for (const value of [user.phone, metadata["phone"], metadata["whatsapp"], metadata["whatsApp"]]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

async function loadAdminBadgeSignals(
  client: { rpc: (name: "member_badges_batch", args: { _member_ids: string[] }) => PromiseLike<{ data: unknown; error: { message: string } | null }> },
  ids: string[],
): Promise<Record<string, MemberBadgeSignals>> {
  const out: Record<string, MemberBadgeSignals> = {};
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const { data, error } = await client.rpc("member_badges_batch", { _member_ids: chunk });
    if (error) throw new Error("We couldn't read member badges. Please try again.");
    Object.assign(out, parseMemberBadgeSignalsMap(data));
  }
  return out;
}

/** Staff read-only: page through all members (including unfinished profiles), searching by name or email. */
export const searchAdminMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) =>
    z.object({
      term: z.string().max(200),
      offset: z.number().int().min(0),
      limit: z.number().int().min(1).max(100),
      badge: z.enum(["", ...BADGE_FILTER_IDS] as [string, ...string[]]).optional().default(""),
    }).parse(value),
  )
  .handler(async ({ data, context }) => {
    await assertStaffReader(context.supabase, context.userId, "list members");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const users = await readAuthUsers(supabaseAdmin);
    const emails = new Map(users.map((u) => [u.id, u.email ?? null]));
    const profiles = await readAllRows(
      (from, to) => supabaseAdmin.from("profiles").select("id,display_name,created_at").order("created_at").order("id").range(from, to),
      "We couldn't read members.",
    );
    const ids = profiles.map((p) => p.id);
    // Use the caller's session so member_badges_batch sees auth.uid() + is_staff().
    const badgesById = await loadAdminBadgeSignals(context.supabase, ids);
    const rows: AdminMemberListRow[] = profiles.map((p) => ({
      id: p.id,
      display_name: p.display_name,
      email: emails.get(p.id) ?? null,
      created_at: p.created_at,
      badges: badgesById[p.id] ?? EMPTY_BADGES,
    }));
    const { page, total } = filterAdminMembers(rows, data.term, data.offset, data.limit, (data.badge || "") as MemberBadgeId | "");
    return {
      members: page.map((m) => ({ id: m.id, email: m.email, badges: m.badges })),
      total,
    };
  });

const EXPORT_PAGE_SIZE = 1000;
type PageResult<T> = { data: T[] | null; error: { message: string } | null };

async function readAllRows<T>(read: (from: number, to: number) => PromiseLike<PageResult<T>>, errorMessage: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += EXPORT_PAGE_SIZE) {
    const { data, error } = await read(from, from + EXPORT_PAGE_SIZE - 1);
    if (error) throw new Error(errorMessage);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < EXPORT_PAGE_SIZE) return rows;
  }
}

export const ADMIN_MEMBER_CSV_HEADERS = [
  "Name", "Email", "Phone", "Location", "Joined Date", "Trial Expiry", "Payment Status", "Paid Date", "Pod Status",
];

type MemberExportInput = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  joinedAt: string;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  membership: { active: boolean; kind: string; current_period_end: string | null } | null;
  paidAt: string | null;
  paidPodTitles: string[];
};

/** One row per member, with launch-aware trial expiry and verified payment/pod facts. */
export function buildAdminMemberCsvRows(members: MemberExportInput[], now = new Date()): string[][] {
  return [
    ADMIN_MEMBER_CSV_HEADERS,
    ...members.map((member) => {
      const trialEnd = trialEndDate(member.trialStartedAt, member.trialEndsAt);
      return [
        member.name ?? "",
        member.email ?? "",
        member.phone ?? "",
        member.location ?? "",
        member.joinedAt.slice(0, 10),
        trialEnd?.toISOString().slice(0, 10) ?? "",
        hasPaidMembership(member.membership, now) ? "Paid" : "Free",
        member.paidAt?.slice(0, 10) ?? "",
        member.paidPodTitles.length ? member.paidPodTitles.map((title) => `Enrolled: ${title}`).join(" | ") : "None",
      ];
    }),
  ];
}

/** Staff read-only: every member with contact, signup, trial, payment and paid pod details, as CSV text. */
export const exportAdminMembersCsv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertStaffReader(context.supabase, context.userId, "export members");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [users, profiles, memberships, payments, enrollments, pods] = await Promise.all([
      readAuthUsers(supabaseAdmin),
      readAllRows(
        (from, to) => supabaseAdmin.from("profiles")
          .select("id,display_name,location,created_at,trial_started_at,trial_ends_at")
          .order("created_at").order("id").range(from, to),
        "We couldn't read members.",
      ),
      readAllRows(
        (from, to) => supabaseAdmin.from("memberships")
          .select("user_id,kind,active,current_period_end,created_at")
          .order("created_at").order("user_id").range(from, to),
        "We couldn't read memberships.",
      ),
      readAllRows(
        (from, to) => supabaseAdmin.from("payments")
          .select("user_id,created_at")
          .eq("status", "paid")
          .in("purpose", ["founding_lifetime", "membership_monthly", "membership_annual"])
          .order("created_at").order("id").range(from, to),
        "We couldn't read payment dates.",
      ),
      readAllRows(
        (from, to) => supabaseAdmin.from("pod_enrollments")
          .select("user_id,pod_id,created_at")
          .eq("status", "paid").order("created_at").order("id").range(from, to),
        "We couldn't read pod enrollments.",
      ),
      readAllRows(
        (from, to) => supabaseAdmin.from("pods")
          .select("id,title").order("created_at").order("id").range(from, to),
        "We couldn't read pod names.",
      ),
    ]);

    const contacts = new Map(users.map((u) => [u.id, { email: u.email ?? null, phone: authContactPhone(u) }]));
    const membershipBy = new Map(memberships.map((m) => [m.user_id, m]));
    const paidAtBy = new Map<string, string>();
    for (const payment of payments) {
      if (!paidAtBy.has(payment.user_id)) paidAtBy.set(payment.user_id, payment.created_at);
    }
    // A verified membership is a safe fallback when an older payment row has no direct match.
    for (const membership of memberships) {
      if (!paidAtBy.has(membership.user_id)) paidAtBy.set(membership.user_id, membership.created_at);
    }
    const podTitleBy = new Map(pods.map((pod) => [pod.id, pod.title]));
    const paidPodsBy = new Map<string, string[]>();
    for (const enrollment of enrollments) {
      const titles = paidPodsBy.get(enrollment.user_id) ?? [];
      titles.push(podTitleBy.get(enrollment.pod_id) ?? "Unnamed pod");
      paidPodsBy.set(enrollment.user_id, titles);
    }

    const rows = buildAdminMemberCsvRows((profiles ?? []).map((profile) => ({
      id: profile.id,
      name: profile.display_name,
      email: contacts.get(profile.id)?.email ?? null,
      phone: contacts.get(profile.id)?.phone ?? null,
      location: profile.location,
      joinedAt: profile.created_at,
      trialStartedAt: profile.trial_started_at,
      trialEndsAt: profile.trial_ends_at,
      membership: membershipBy.get(profile.id) ?? null,
      paidAt: paidAtBy.get(profile.id) ?? null,
      paidPodTitles: paidPodsBy.get(profile.id) ?? [],
    })));
    return { csv: toCsv(rows), count: rows.length - 1 };
  });
