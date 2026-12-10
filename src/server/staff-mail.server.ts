import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { noticeText, TEMPLATE_VERSION } from "@/lib/event-notifications";
import { preferNotificationEmail } from "@/lib/notification-email";
import {
  STAFF_MAIL_FROM,
  STAFF_MAIL_REPLY_TO,
  STAFF_MAIL_SELECTED_CAP,
  STAFF_MAIL_TEMPLATE,
  buildStaffNotice,
  staffCampaignScheduleKey,
  staffForceScheduleKey,
  staffMailFirstName,
  staffTestScheduleKey,
  type StaffMailMode,
} from "@/lib/staff-mail";
import { renderNoticeHtml, sendResendMessage } from "@/server/email.server";

type DbError = { code?: string; message?: string } | null;

type StoredMail = { subject: string; text: string; html: string };

type DeliveryRow = {
  id: string;
  template_key: string;
  channel: string;
  recipient_key: string;
  recipient_address: string | null;
  status: string;
  attempt_count: number;
  payload: StoredMail | null;
  event_id: string | null;
};

type StaffRecipient = { userId: string; email: string; displayName: string | null };

function db() {
  return supabaseAdmin as unknown as SupabaseClient;
}

function missing(error: DbError) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? "");
}

function staffMailConfigured() {
  return Boolean(process.env["RESEND_API_KEY"]);
}

async function readAuthEmails() {
  const emails = new Map<string, string>();
  for (let page = 1; ; page += 1) {
    const res = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (res.error) throw new Error("We couldn't read member contact details.");
    for (const user of res.data.users) {
      const email = user.email?.trim();
      if (email) emails.set(user.id, email);
    }
    if (res.data.users.length < 1000) return emails;
  }
}

type ProfileMailRow = { id: string; display_name: string | null; notification_email: string | null };

function deliveryEmailFor(row: ProfileMailRow, authEmails: Map<string, string>) {
  return preferNotificationEmail(row.notification_email) ?? authEmails.get(row.id) ?? null;
}

async function readAllProfiles() {
  const rows: ProfileMailRow[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await db()
      .from("profiles")
      .select("id,display_name,notification_email")
      .order("created_at")
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw new Error("We couldn't read members.");
    rows.push(...((data ?? []) as ProfileMailRow[]));
    if ((data?.length ?? 0) < pageSize) return rows;
  }
}

export async function loadStaffMailRecipients(input: { mode: StaffMailMode; memberIds?: string[] | undefined }): Promise<StaffRecipient[]> {
  const emails = await readAuthEmails();
  if (input.mode === "selected") {
    const ids = [...new Set(input.memberIds ?? [])].slice(0, STAFF_MAIL_SELECTED_CAP);
    if (ids.length === 0) return [];
    const { data, error } = await db().from("profiles").select("id,display_name,notification_email").in("id", ids);
    if (error) throw new Error("We couldn't read the selected members.");
    const recipients: StaffRecipient[] = [];
    for (const row of (data ?? []) as ProfileMailRow[]) {
      const email = deliveryEmailFor(row, emails);
      if (!email) continue;
      recipients.push({ userId: row.id, email, displayName: row.display_name });
    }
    return recipients;
  }
  const profiles = await readAllProfiles();
  const recipients: StaffRecipient[] = [];
  for (const row of profiles) {
    const email = deliveryEmailFor(row, emails);
    if (!email) continue;
    recipients.push({ userId: row.id, email, displayName: row.display_name });
  }
  return recipients;
}

export async function countStaffMailAudience(input: { mode: StaffMailMode; memberIds?: string[] | undefined }) {
  const recipients = await loadStaffMailRecipients(input);
  return {
    recipients: recipients.length,
    from: STAFF_MAIL_FROM,
    replyTo: [...STAFF_MAIL_REPLY_TO],
  };
}

async function claimAndFinish(row: DeliveryRow, send: () => Promise<{ ok: boolean; reason?: "not_configured" | "failed"; error?: string | undefined }>) {
  if (row.status === "sent" || row.status === "cancelled") return { ok: true as const, skipped: true as const };
  if (row.status === "failed" && row.attempt_count >= 3) return { ok: true as const, skipped: true as const };
  if (!row.recipient_address) {
    await db().from("notification_deliveries").update({ status: "not_configured", error: "No recipient address" }).eq("id", row.id);
    return { ok: false as const, skipped: true as const };
  }
  if (!staffMailConfigured()) {
    await db().from("notification_deliveries").update({ status: "not_configured", error: "Resend is not configured" }).eq("id", row.id);
    return { ok: false as const, skipped: true as const };
  }
  const nextAttempt = row.attempt_count + 1;
  const { data: claimed } = await db().from("notification_deliveries")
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
    await db().from("notification_deliveries").update({ status: "not_configured", attempt_count: row.attempt_count, error: result.error ?? "Not configured" }).eq("id", row.id);
    return { ok: false as const, skipped: true as const };
  }
  await db().from("notification_deliveries").update({ status: "failed", error: result.error ?? "Delivery failed" }).eq("id", row.id);
  return { ok: false as const, skipped: false as const };
}

async function deliverStaffMail(input: {
  recipientUserId: string | null;
  recipientAddress: string;
  recipientKey: string;
  scheduleKey: string;
  notice: ReturnType<typeof buildStaffNotice>;
  replyTo?: string[] | undefined;
}) {
  const payload: StoredMail = {
    subject: input.notice.subject,
    text: noticeText(input.notice),
    html: "",
  };
  const insert = await db().from("notification_deliveries").insert({
    template_key: STAFF_MAIL_TEMPLATE,
    template_version: TEMPLATE_VERSION,
    channel: "email",
    recipient_user_id: input.recipientUserId,
    recipient_address: input.recipientAddress,
    recipient_key: input.recipientKey,
    event_id: null,
    schedule_key: input.scheduleKey,
    timezone: null,
    scheduled_for: new Date().toISOString(),
    status: "pending",
    payload,
  }).select("id,template_key,channel,recipient_key,recipient_address,status,attempt_count,payload,event_id").maybeSingle();

  if (missing(insert.error as DbError)) return { ok: false as const, skipped: true as const };
  let row = insert.data as DeliveryRow | null;
  if (!row && insert.error && (insert.error as DbError)?.code === "23505") {
    const existing = await db().from("notification_deliveries")
      .select("id,template_key,channel,recipient_key,recipient_address,status,attempt_count,payload,event_id")
      .eq("template_key", STAFF_MAIL_TEMPLATE)
      .eq("channel", "email")
      .eq("recipient_key", input.recipientKey)
      .is("event_id", null)
      .eq("schedule_key", input.scheduleKey)
      .maybeSingle();
    row = existing.data as DeliveryRow | null;
  } else if (insert.error) {
    return { ok: false as const, skipped: true as const };
  }
  if (!row) return { ok: false as const, skipped: true as const };
  if (row.status === "sent" || row.status === "cancelled") return { ok: true as const, skipped: true as const };

  return claimAndFinish({ ...row, payload }, async () => {
    const sent = await sendResendMessage({
      to: input.recipientAddress,
      subject: input.notice.subject,
      text: noticeText(input.notice),
      html: renderNoticeHtml(input.notice),
      from: STAFF_MAIL_FROM,
      replyTo: input.replyTo?.length ? input.replyTo : [...STAFF_MAIL_REPLY_TO],
    });
    return sent.ok ? { ok: true } : { ok: false, reason: sent.reason, error: sent.reason === "failed" ? sent.error : undefined };
  });
}

export async function sendStaffMailTestTo(input: {
  to: string;
  recipientKey: string;
  displayName?: string | null;
  subject: string;
  body: string;
  replyTo?: string[] | undefined;
}) {
  const notice = buildStaffNotice({
    subject: `[Test] ${input.subject.trim()}`,
    body: input.body,
    firstName: staffMailFirstName(input.displayName),
  });
  return deliverStaffMail({
    recipientUserId: null,
    recipientAddress: input.to,
    recipientKey: input.recipientKey,
    scheduleKey: staffTestScheduleKey(),
    notice,
    replyTo: input.replyTo,
  });
}

export async function dispatchStaffMail(input: {
  mode: StaffMailMode;
  subject: string;
  body: string;
  memberIds?: string[] | undefined;
  replyTo?: string[] | undefined;
}) {
  const recipients = await loadStaffMailRecipients(input);
  const scheduleKey = input.mode === "selected"
    ? staffForceScheduleKey(crypto.randomUUID())
    : staffCampaignScheduleKey(input.subject, input.body);

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  for (const recipient of recipients) {
    const notice = buildStaffNotice({
      subject: input.subject,
      body: input.body,
      firstName: staffMailFirstName(recipient.displayName),
    });
    const result = await deliverStaffMail({
      recipientUserId: recipient.userId,
      recipientAddress: recipient.email,
      recipientKey: recipient.userId,
      scheduleKey,
      notice,
      replyTo: input.replyTo,
    });
    if (result.ok && !result.skipped) sent += 1;
    else if (result.ok && result.skipped) skipped += 1;
    else failed += 1;
  }
  return { ok: true as const, recipients: recipients.length, sent, skipped, failed };
}
