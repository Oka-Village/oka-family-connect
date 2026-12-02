import { createServerFn } from "@tanstack/react-start";

import { assertStaffReader } from "@/lib/admin-members.functions";
import { isPodPayment, paymentTypeLabel, planLabel } from "@/lib/community-notifications";
import { hasPaidMembership } from "@/lib/membership";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AdminPaidPaymentRow = {
  id: string;
  paidAt: string;
  amountCents: number;
  purpose: string;
  paymentType: string;
  planLabel: string;
  status: string;
  podName: string | null;
};

export type AdminPaidMemberRow = {
  userId: string;
  name: string;
  email: string | null;
  subscribed: boolean;
  membershipKind: string | null;
  periodEnd: string | null;
  subscriptionTotalCents: number;
  podTotalCents: number;
  payments: AdminPaidPaymentRow[];
};

/** Staff read-only: paid vs unpaid members with subscription and Pod payment history. */
export const listAdminPaidMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertStaffReader(context.supabase, context.userId, "view paid members");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date();

    const [{ data: profiles, error: pErr }, { data: memberships, error: mErr }, { data: payments, error: payErr }, { data: enrollments, error: eErr }] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("id,display_name"),
        supabaseAdmin.from("memberships").select("user_id,kind,active,current_period_end"),
        supabaseAdmin
          .from("payments")
          .select("id,user_id,amount_cents,purpose,status,created_at,metadata")
          .eq("status", "paid")
          .order("created_at", { ascending: false }),
        supabaseAdmin.from("pod_enrollments").select("payment_id,pod_id,pods(title)").eq("status", "paid"),
      ]);

    if (pErr) throw new Error("We couldn't read member profiles.");
    if (mErr) throw new Error("We couldn't read memberships.");
    if (payErr) throw new Error("We couldn't read payments.");
    if (eErr) throw new Error("We couldn't read pod enrollments.");

    const emails = new Map<string, string | null>();
    for (let page = 1; ; page++) {
      const res = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (res.error) throw new Error("We couldn't read member emails.");
      for (const user of res.data.users) emails.set(user.id, user.email ?? null);
      if (res.data.users.length < 1000) break;
    }

    const membershipBy = new Map((memberships ?? []).map((row) => [row.user_id, row]));
    const podTitleByPayment = new Map<string, string>();
    for (const enrollment of enrollments ?? []) {
      if (!enrollment.payment_id) continue;
      const title = (enrollment as { pods?: { title?: string } | null }).pods?.title?.trim();
      if (title) podTitleByPayment.set(enrollment.payment_id, title);
    }

    const paymentsByUser = new Map<string, AdminPaidPaymentRow[]>();
    for (const payment of payments ?? []) {
      const metadata = (payment.metadata ?? {}) as Record<string, unknown>;
      if (metadata["test"] === "true") continue;
      const fromMeta = typeof metadata["pod_title"] === "string" ? metadata["pod_title"].trim() : "";
      const row: AdminPaidPaymentRow = {
        id: payment.id,
        paidAt: payment.created_at,
        amountCents: Number(payment.amount_cents ?? 0),
        purpose: payment.purpose,
        paymentType: paymentTypeLabel(payment.purpose),
        planLabel: planLabel(payment.purpose),
        status: payment.status,
        podName: fromMeta || podTitleByPayment.get(payment.id) || null,
      };
      const list = paymentsByUser.get(payment.user_id) ?? [];
      list.push(row);
      paymentsByUser.set(payment.user_id, list);
    }

    const rows: AdminPaidMemberRow[] = (profiles ?? []).map((profile) => {
      const membership = membershipBy.get(profile.id) ?? null;
      const subscribed = hasPaidMembership(membership, now);
      const memberPayments = paymentsByUser.get(profile.id) ?? [];
      return {
        userId: profile.id,
        name: profile.display_name?.trim() || "Unnamed member",
        email: emails.get(profile.id) ?? null,
        subscribed,
        membershipKind: membership?.kind ?? null,
        periodEnd: membership?.current_period_end ?? null,
        subscriptionTotalCents: memberPayments
          .filter((row) => !isPodPayment(row.purpose))
          .reduce((sum, row) => sum + row.amountCents, 0),
        podTotalCents: memberPayments.filter((row) => isPodPayment(row.purpose)).reduce((sum, row) => sum + row.amountCents, 0),
        payments: memberPayments,
      };
    });

    rows.sort((a, b) => {
      if (a.subscribed !== b.subscribed) return a.subscribed ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return {
      subscribedCount: rows.filter((row) => row.subscribed).length,
      unpaidCount: rows.filter((row) => !row.subscribed).length,
      members: rows,
    };
  });
