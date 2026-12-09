/**
 * Cron runner for trial-ending reminders: email at 2 days, in-app bell at 24h.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { TEMPLATE_VERSION, noticeText } from "@/lib/event-notifications";
import {
  TRIAL_ENDING_BELL_TEMPLATE,
  TRIAL_ENDING_STAFF_TEMPLATE,
  trialEndingStaffNotice,
  trialEndingStaffRecipientKey,
  dueTrialReminders,
  resolveTrialEndForReminder,
  shouldSendTrialReminder,
  trialEndInReminderHorizon,
  trialEndingBellCopy,
  trialEndingEmailNotice,
  trialReminderChannel,
  trialReminderScheduleKey,
  trialReminderTemplate,
  type TrialReminderKind,
} from "@/lib/trial-reminders";
import { emailOf, staffIds } from "@/server/community-alerts.server";
import { resendConfigured, sendResendEmail } from "@/server/email.server";

type DbError = { code?: string; message?: string } | null;
type Channel = "email" | "in_app";

type DeliveryRow = {
  id: string;
  template_key: string;
  channel: Channel;
  recipient_key: string;
  recipient_address: string | null;
  status: string;
  attempt_count: number;
  payload: { subject: string; text: string; html: string } | null;
  event_id: string | null;
};

type ProfileRow = {
  id: string;
  display_name: string | null;
  member_status: string | null;
  complimentary_access: boolean | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
};

type MembershipRow = {
  user_id: string;
  active: boolean;
  kind: string;
  current_period_end: string | null;
};

function db() {
  return supabaseAdmin as unknown as SupabaseClient;
}

function missing(error: DbError) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? "");
}

async function claimAndFinish(
  row: DeliveryRow,
  send: () => Promise<{ ok: boolean; reason?: "not_configured" | "failed"; error?: string | undefined }>,
) {
  if (row.status === "sent" || row.status === "cancelled") return { ok: true as const, skipped: true as const };
  if (row.status === "failed" && row.attempt_count >= 3) return { ok: true as const, skipped: true as const };
  if (row.channel === "email" && !row.recipient_address) {
    await db().from("notification_deliveries").update({ status: "not_configured", error: "No recipient address" }).eq("id", row.id);
    return { ok: false as const, skipped: true as const };
  }
  if (row.channel === "email" && !resendConfigured()) {
    await db().from("notification_deliveries").update({ status: "not_configured", error: "Resend is not configured" }).eq("id", row.id);
    return { ok: false as const, skipped: true as const };
  }
  const nextAttempt = row.attempt_count + 1;
  const { data: claimed } = await db()
    .from("notification_deliveries")
    .update({ attempt_count: nextAttempt, status: "pending", error: null })
    .eq("id", row.id)
    .eq("attempt_count", row.attempt_count)
    .in("status", ["pending", "failed", "not_configured"])
    .lt("attempt_count", 3)
    .select("id")
    .maybeSingle();
  if (!claimed) return { ok: true as const, skipped: true as const };
  const result = await send();
  if (result.ok) {
    await db().from("notification_deliveries").update({ status: "sent", sent_at: new Date().toISOString(), error: null }).eq("id", row.id);
    return { ok: true as const, skipped: false as const };
  }
  if (result.reason === "not_configured") {
    await db()
      .from("notification_deliveries")
      .update({ status: "not_configured", attempt_count: row.attempt_count, error: result.error ?? "Not configured" })
      .eq("id", row.id);
    return { ok: false as const, skipped: true as const };
  }
  await db().from("notification_deliveries").update({ status: "failed", error: result.error ?? "Delivery failed" }).eq("id", row.id);
  return { ok: false as const, skipped: false as const };
}

async function deliverTrialReminder(input: {
  kind: TrialReminderKind;
  recipientUserId: string;
  recipientAddress: string | null;
  displayName: string | null;
  end: Date;
}) {
  const templateKey = trialReminderTemplate(input.kind);
  const channel = trialReminderChannel(input.kind);
  const scheduleKey = trialReminderScheduleKey(input.end);
  const notice = trialEndingEmailNotice({ displayName: input.displayName });
  const bell = trialEndingBellCopy();
  const payload = {
    subject: channel === "email" ? notice.subject : bell.title,
    text: channel === "email" ? noticeText(notice) : bell.body,
    html: "",
  };

  const insert = await db()
    .from("notification_deliveries")
    .insert({
      template_key: templateKey,
      template_version: TEMPLATE_VERSION,
      channel,
      recipient_user_id: input.recipientUserId,
      recipient_address: input.recipientAddress,
      recipient_key: input.recipientUserId,
      event_id: null,
      schedule_key: scheduleKey,
      timezone: null,
      scheduled_for: new Date().toISOString(),
      status: "pending",
      payload,
    })
    .select("id,template_key,channel,recipient_key,recipient_address,status,attempt_count,payload,event_id")
    .maybeSingle();

  if (missing(insert.error as DbError)) return { ok: false as const, skipped: true as const };
  let row = insert.data as DeliveryRow | null;
  if (!row && insert.error && (insert.error as DbError)?.code === "23505") {
    const existing = await db()
      .from("notification_deliveries")
      .select("id,template_key,channel,recipient_key,recipient_address,status,attempt_count,payload,event_id")
      .eq("template_key", templateKey)
      .eq("channel", channel)
      .eq("recipient_key", input.recipientUserId)
      .is("event_id", null)
      .eq("schedule_key", scheduleKey)
      .maybeSingle();
    row = existing.data as DeliveryRow | null;
  } else if (insert.error) {
    return { ok: false as const, skipped: true as const };
  }
  if (!row) return { ok: false as const, skipped: true as const };
  if (row.status === "sent" || row.status === "cancelled") return { ok: true as const, skipped: true as const };

  return claimAndFinish({ ...row, recipient_address: input.recipientAddress ?? row.recipient_address }, async () => {
    if (channel === "in_app") {
      const note = await db().from("notifications").insert({
        user_id: input.recipientUserId,
        type: TRIAL_ENDING_BELL_TEMPLATE,
        title: bell.title,
        body: bell.body,
        link: bell.link,
      });
      if (note.error) return { ok: false, reason: "failed" as const, error: note.error.message };
      return { ok: true };
    }
    if (!input.recipientAddress) return { ok: false, reason: "failed" as const, error: "No email address" };
    const sent = await sendResendEmail({
      to: input.recipientAddress,
      notice,
      idempotencyKey: `trial-ending/${row.id}`,
    });
    return sent.ok
      ? { ok: true }
      : { ok: false, reason: sent.reason === "not_configured" ? "not_configured" : "failed", error: sent.error };
  });
}

const DELIVERY_COLUMNS = "id,template_key,channel,recipient_key,recipient_address,status,attempt_count,payload,event_id";

/** One email per staff member per trial end; the unique delivery key prevents repeats. */
async function deliverStaffTrialAlert(input: {
  staffId: string;
  staffAddress: string;
  memberId: string;
  memberName: string | null;
  memberEmail: string | null;
  end: Date;
}) {
  const recipientKey = trialEndingStaffRecipientKey(input.staffId, input.memberId);
  const scheduleKey = trialReminderScheduleKey(input.end);
  const notice = trialEndingStaffNotice({ memberName: input.memberName, memberEmail: input.memberEmail, end: input.end });
  const insert = await db()
    .from("notification_deliveries")
    .insert({
      template_key: TRIAL_ENDING_STAFF_TEMPLATE,
      template_version: TEMPLATE_VERSION,
      channel: "email",
      recipient_user_id: input.staffId,
      recipient_address: input.staffAddress,
      recipient_key: recipientKey,
      event_id: null,
      schedule_key: scheduleKey,
      timezone: null,
      scheduled_for: new Date().toISOString(),
      status: "pending",
      payload: { subject: notice.subject, text: noticeText(notice), html: "" },
    })
    .select(DELIVERY_COLUMNS)
    .maybeSingle();
  if (missing(insert.error as DbError)) return { ok: false as const, skipped: true as const };
  let row = insert.data as DeliveryRow | null;
  if (!row && (insert.error as DbError)?.code === "23505") {
    const existing = await db()
      .from("notification_deliveries")
      .select(DELIVERY_COLUMNS)
      .eq("template_key", TRIAL_ENDING_STAFF_TEMPLATE)
      .eq("channel", "email")
      .eq("recipient_key", recipientKey)
      .is("event_id", null)
      .eq("schedule_key", scheduleKey)
      .maybeSingle();
    row = existing.data as DeliveryRow | null;
  } else if (insert.error) {
    return { ok: false as const, skipped: true as const };
  }
  if (!row) return { ok: false as const, skipped: true as const };
  const delivery = row;
  return claimAndFinish({ ...delivery, recipient_address: input.staffAddress }, async () => {
    const sent = await sendResendEmail({ to: input.staffAddress, notice, idempotencyKey: `trial-ending-staff/${delivery.id}` });
    return sent.ok
      ? { ok: true }
      : { ok: false, reason: sent.reason === "not_configured" ? "not_configured" : "failed", error: sent.error };
  });
}

let staffCache: { id: string; address: string }[] | null = null;
async function staffRecipients() {
  if (staffCache) return staffCache;
  const ids = await staffIds();
  const rows = await Promise.all(ids.map(async (id) => ({ id, address: await emailOf(id) })));
  staffCache = rows.filter((r): r is { id: string; address: string } => Boolean(r.address));
  return staffCache;
}

async function loadMemberships(userIds: string[]) {
  if (!userIds.length) return new Map<string, MembershipRow>();
  const { data, error } = await db()
    .from("memberships")
    .select("user_id,active,kind,current_period_end")
    .in("user_id", userIds);
  if (error || missing(error as DbError)) return new Map<string, MembershipRow>();
  return new Map(((data ?? []) as MembershipRow[]).map((row) => [row.user_id, row]));
}

/** Scan active trials and send due email (2d) / bell (24h) reminders. */
export async function runScheduledTrialReminders(now = new Date()) {
  staffCache = null;
  const deadline = Date.now() + 25_000;
  let processed = 0;
  let sent = 0;
  let page = 0;
  const pageSize = 100;

  while (Date.now() < deadline) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, error } = await db()
      .from("profiles")
      .select("id,display_name,member_status,complimentary_access,trial_started_at,trial_ends_at")
      .eq("complimentary_access", false)
      .or("trial_started_at.not.is.null,trial_ends_at.not.is.null")
      .order("id", { ascending: true })
      .range(from, to);

    if (missing(error as DbError)) return { ok: false as const, processed, sent, skipped: true as const };
    if (error) {
      console.error("[trial-reminders] profile scan failed", error.message);
      return { ok: false as const, processed, sent };
    }

    const rows = (data ?? []) as ProfileRow[];
    if (!rows.length) break;

    const candidates: { profile: ProfileRow; end: Date; kinds: TrialReminderKind[] }[] = [];
    for (const profile of rows) {
      const end = resolveTrialEndForReminder(profile.trial_started_at, profile.trial_ends_at);
      if (!end || !trialEndInReminderHorizon(end, now)) continue;
      const kinds = dueTrialReminders({ now, end });
      if (!kinds.length) continue;
      candidates.push({ profile, end, kinds });
    }

    const membershipBy = await loadMemberships(candidates.map((c) => c.profile.id));

    for (const candidate of candidates) {
      if (Date.now() >= deadline) {
        return { ok: true as const, processed, sent, remaining: true as const };
      }
      const { profile, end, kinds } = candidate;
      if (!shouldSendTrialReminder({
        complimentaryAccess: profile.complimentary_access,
        memberStatus: profile.member_status,
        membership: membershipBy.get(profile.id) ?? null,
        now,
      })) {
        continue;
      }

      const address = kinds.includes("email_2d") ? await emailOf(profile.id) : null;
      for (const kind of kinds) {
        if (Date.now() >= deadline) {
          return { ok: true as const, processed, sent, remaining: true as const };
        }
        processed += 1;
        const result = await deliverTrialReminder({
          kind,
          recipientUserId: profile.id,
          recipientAddress: kind === "email_2d" ? address : null,
          displayName: profile.display_name,
          end,
        });
        if (result.ok && !result.skipped) sent += 1;
        // Stay below the default provider's two-email-per-second limit.
        if (kind === "email_2d" && !result.skipped) {
          await new Promise((resolve) => setTimeout(resolve, 550));
        }
        if (kind === "email_2d") {
          for (const staff of await staffRecipients()) {
            if (Date.now() >= deadline) return { ok: true as const, processed, sent, remaining: true as const };
            if (staff.id === profile.id) continue;
            const staffResult = await deliverStaffTrialAlert({
              staffId: staff.id,
              staffAddress: staff.address,
              memberId: profile.id,
              memberName: profile.display_name,
              memberEmail: address,
              end,
            });
            if (staffResult.ok && !staffResult.skipped) {
              sent += 1;
              await new Promise((resolve) => setTimeout(resolve, 550));
            }
          }
        }
      }
    }

    if (rows.length < pageSize) break;
    page += 1;
  }

  return { ok: true as const, processed, sent };
}

export async function handleTrialEndingReminders() {
  try {
    const result = await runScheduledTrialReminders();
    return Response.json(result, { status: result.ok ? 200 : 503 });
  } catch (error) {
    console.error(error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
