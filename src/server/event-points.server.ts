import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { PRODUCTION_ORIGIN } from "@/lib/affiliate-share";
import {
  ACCOUNTING_TIMEZONE,
  accountingMonthId,
  EVENT_POINTS_RULES,
  isEventPointsCutoverMonth,
  isReviewWindowOpen,
  reviewWindowClosesAt,
} from "@/lib/open-accounting/event-points";
import { TEMPLATE_VERSION, type EventNotice, noticeText } from "@/lib/event-notifications";
import { sendResendEmail, resendConfigured } from "@/server/email.server";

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

type EventRow = {
  id: string;
  title: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  host_id: string | null;
  timezone: string | null;
};

const REVIEW_TEMPLATE = "event_review_request";
/** Review requests only go out for events ending after automation launched, so older events never get a backlog of emails. */
export const REVIEW_NOTIFICATIONS_START = "2026-12-01T09:30:00Z";

function db() {
  return supabaseAdmin as unknown as SupabaseClient;
}

function missing(error: DbError) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? "");
}

function reviewUrl(eventId: string) {
  return `${PRODUCTION_ORIGIN}/events/${eventId}/review`;
}

function reviewScheduleKey(endsAt: string) {
  return `review:${new Date(endsAt).toISOString()}`;
}

function reviewNotice(input: { title: string; reviewHref: string }): EventNotice {
  return {
    subject: `How was ${input.title}?`,
    paragraphs: [
      `Thanks for being part of ${input.title}.`,
      "Please say whether you attended and completed the session, and optionally leave a rating or note for the facilitator.",
    ],
    links: [{ label: "Open the review form", href: input.reviewHref }],
    kumoji: true,
    mood: "warm",
  };
}

async function memberEmail(userId: string) {
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error) return null;
  return data.user?.email ?? null;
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

async function deliverReview(input: {
  channel: Channel;
  recipientUserId: string;
  recipientAddress: string | null;
  eventId: string;
  endsAt: string;
  timezone: string | null;
  notice: EventNotice;
}) {
  const scheduleKey = reviewScheduleKey(input.endsAt);
  const payload = {
    subject: input.notice.subject,
    text: noticeText(input.notice),
    html: "",
  };
  const insert = await db()
    .from("notification_deliveries")
    .insert({
      template_key: REVIEW_TEMPLATE,
      template_version: TEMPLATE_VERSION,
      channel: input.channel,
      recipient_user_id: input.recipientUserId,
      recipient_address: input.recipientAddress,
      recipient_key: input.recipientUserId,
      event_id: input.eventId,
      schedule_key: scheduleKey,
      timezone: input.timezone,
      scheduled_for: new Date().toISOString(),
      status: "pending",
      payload,
    })
    .select("id,template_key,channel,recipient_key,recipient_address,status,attempt_count,payload,event_id")
    .maybeSingle();

  let row = insert.data as DeliveryRow | null;
  if (insert.error) {
    if (insert.error.code !== "23505") return { ok: false as const };
    const existing = await db()
      .from("notification_deliveries")
      .select("id,template_key,channel,recipient_key,recipient_address,status,attempt_count,payload,event_id")
      .eq("template_key", REVIEW_TEMPLATE)
      .eq("channel", input.channel)
      .eq("recipient_key", input.recipientUserId)
      .eq("event_id", input.eventId)
      .eq("schedule_key", scheduleKey)
      .maybeSingle();
    row = existing.data as DeliveryRow | null;
  }
  if (!row) return { ok: false as const };

  return claimAndFinish(row, async () => {
    if (input.channel === "in_app") {
      const note = await db().from("notifications").insert({
        user_id: input.recipientUserId,
        type: REVIEW_TEMPLATE,
        title: input.notice.subject,
        body: payload.text,
        link: `/events/${input.eventId}/review`,
      });
      if (note.error) return { ok: false, reason: "failed" as const, error: note.error.message };
      return { ok: true };
    }
    if (!input.recipientAddress) return { ok: false, reason: "failed" as const, error: "No email address" };
    const sent = await sendResendEmail({ to: input.recipientAddress, notice: input.notice });
    return sent.ok
      ? { ok: true }
      : { ok: false, reason: sent.reason === "not_configured" ? "not_configured" : "failed", error: sent.error };
  });
}

async function reviewAudience(eventId: string, hostId: string | null) {
  const { data: rsvps, error } = await db()
    .from("event_rsvps")
    .select("user_id,status,attended")
    .eq("event_id", eventId)
    .in("status", ["going", "awaiting_reconfirmation"]);
  if (error || missing(error)) return [] as string[];
  const ids = new Set<string>();
  for (const row of (rsvps ?? []) as { user_id: string; status: string; attended: boolean }[]) {
    if (hostId && row.user_id === hostId) continue;
    if (row.attended || row.status === "going" || row.status === "awaiting_reconfirmation") {
      ids.add(row.user_id);
    }
  }
  const { data: attendedOnly } = await db()
    .from("event_rsvps")
    .select("user_id")
    .eq("event_id", eventId)
    .eq("attended", true);
  for (const row of (attendedOnly ?? []) as { user_id: string }[]) {
    if (hostId && row.user_id === hostId) continue;
    ids.add(row.user_id);
  }
  return [...ids];
}

/** Freeze RSVP-at-start for recently started events; rebuild actions for ended events. */
export async function runEventPointsSignalJobs(now = new Date()) {
  const deadline = Date.now() + 25_000;
  let frozen = 0;
  let rebuilt = 0;

  const startedSince = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();
  const { data: started, error: startedError } = await db()
    .from("events")
    .select("id,starts_at,status")
    .in("status", ["published", "completed"])
    .lte("starts_at", now.toISOString())
    .gte("starts_at", startedSince)
    .limit(100);
  if (!missing(startedError)) {
    for (const event of (started ?? []) as { id: string }[]) {
      if (Date.now() >= deadline) break;
      const { error } = await db().rpc("freeze_event_rsvp_at_start", { _event_id: event.id });
      if (!error) frozen += 1;
    }
  }

  const endedSince = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const { data: ended, error: endedError } = await db()
    .from("events")
    .select("id,ends_at,starts_at,status")
    .in("status", ["published", "completed"])
    .or(`ends_at.lte.${now.toISOString()},and(ends_at.is.null,starts_at.lte.${now.toISOString()})`)
    .gte("starts_at", endedSince)
    .limit(100);
  if (!missing(endedError)) {
    for (const event of (ended ?? []) as { id: string }[]) {
      if (Date.now() >= deadline) break;
      const { error } = await db().rpc("rebuild_event_point_actions", { _event_id: event.id });
      if (!error) rebuilt += 1;
    }
  }

  return { ok: true as const, frozen, rebuilt };
}

/** One bell + one email per eligible member after the event ends. */
export async function runEventReviewNotifications(now = new Date()) {
  const deadline = Date.now() + 25_000;
  let processed = 0;
  const lookback = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const since = lookback > REVIEW_NOTIFICATIONS_START ? lookback : REVIEW_NOTIFICATIONS_START;
  const { data, error } = await db()
    .from("events")
    .select("id,title,status,starts_at,ends_at,host_id,timezone")
    .in("status", ["published", "completed"])
    .not("ends_at", "is", null)
    .lte("ends_at", now.toISOString())
    .gte("ends_at", since)
    .order("ends_at", { ascending: false })
    .limit(80);
  if (missing(error)) return { ok: false as const, processed, skipped: true as const };
  if (error) return { ok: false as const, processed };

  for (const event of (data ?? []) as EventRow[]) {
    if (Date.now() >= deadline) return { ok: true as const, processed, remaining: true as const };
    const endsAt = event.ends_at ?? event.starts_at;
    if (!endsAt) continue;
    let monthId: string;
    try {
      monthId = accountingMonthId(endsAt);
    } catch {
      continue;
    }
    if (!isReviewWindowOpen(monthId, now)) continue;

    const audience = await reviewAudience(event.id, event.host_id);
    const notice = reviewNotice({ title: event.title, reviewHref: reviewUrl(event.id) });
    for (const userId of audience) {
      if (Date.now() >= deadline) return { ok: true as const, processed, remaining: true as const };
      await deliverReview({
        channel: "in_app",
        recipientUserId: userId,
        recipientAddress: null,
        eventId: event.id,
        endsAt,
        timezone: event.timezone,
        notice,
      });
      const email = await memberEmail(userId);
      await deliverReview({
        channel: "email",
        recipientUserId: userId,
        recipientAddress: email,
        eventId: event.id,
        endsAt,
        timezone: event.timezone,
        notice,
      });
      processed += 1;
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  return { ok: true as const, processed, remaining: false as const };
}

function bangkokMonthId(date: Date): string {
  return accountingMonthId(date.toISOString(), ACCOUNTING_TIMEZONE);
}

function previousBangkokMonthId(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ACCOUNTING_TIMEZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  if (!year || !month) throw new Error("Could not derive Bangkok month");
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  return `${prevYear}-${String(prevMonth).padStart(2, "0")}`;
}

/** Refresh provisional statements; finalize prior months after the 7-day window. */
export async function runEventPointsStatementJobs(now = new Date()) {
  const current = bangkokMonthId(now);
  const previous = previousBangkokMonthId(now);
  let provisional = 0;
  let finalized = 0;

  for (const monthId of [current, previous]) {
    const { error } = await db().rpc("upsert_provisional_event_points_statement", {
      _period_month: monthId,
      _eligible_revenue_cents: null,
    });
    if (!error) provisional += 1;
  }

  if (isEventPointsCutoverMonth(previous) && !isReviewWindowOpen(previous, now, EVENT_POINTS_RULES)) {
    const closes = reviewWindowClosesAt(previous);
    if (now.getTime() >= closes.getTime()) {
      const { error } = await db().rpc("finalize_event_points_statement", { _period_month: previous });
      if (!error) finalized += 1;
    }
  }

  return { ok: true as const, provisional, finalized, current, previous };
}

export async function handleEventPointsJobs(kind: "signals" | "reviews" | "statements" | "all") {
  if (kind === "signals") return runEventPointsSignalJobs();
  if (kind === "reviews") return runEventReviewNotifications();
  if (kind === "statements") return runEventPointsStatementJobs();
  const signals = await runEventPointsSignalJobs();
  const reviews = await runEventReviewNotifications();
  const statements = await runEventPointsStatementJobs();
  return { ok: true as const, signals, reviews, statements };
}
