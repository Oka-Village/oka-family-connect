import { PRODUCTION_ORIGIN } from "./affiliate-share";
import { REMINDER_LATE_WINDOW, firstNameFromDisplayName, type EventNotice } from "./event-notifications";
import { hasPaidMembership } from "./membership";
import { trialEndDate } from "./trial-access";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Email delivery template — 2 days before trial end. */
export const TRIAL_ENDING_EMAIL_TEMPLATE = "trial_ending_email_2d";
/** In-app bell template — 24 hours before trial end. */
export const TRIAL_ENDING_BELL_TEMPLATE = "trial_ending_bell_24h";

export const TRIAL_ENDING_LINK = "/membership";

/** How far ahead to scan for trials that may need a reminder. */
export const TRIAL_REMINDER_HORIZON_MS = 2 * DAY + REMINDER_LATE_WINDOW;

export type TrialReminderKind = "email_2d" | "bell_24h";

function due(now: number, moment: number) {
  return moment <= now && now - moment <= REMINDER_LATE_WINDOW;
}

/**
 * Which trial-ending channels are due right now.
 * Email fires at end − 2d; bell at end − 24h. Windows do not overlap with the
 * shared 12h late window, so both can appear only across separate cron ticks.
 */
export function dueTrialReminders(input: { now: Date; end: Date }): TrialReminderKind[] {
  const end = input.end.getTime();
  const now = input.now.getTime();
  if (!Number.isFinite(end) || !Number.isFinite(now) || end <= now) return [];
  const dueKinds: TrialReminderKind[] = [];
  // Prefer the nearer (24h) window first when listing, matching dueReminder order.
  if (due(now, end - DAY)) dueKinds.push("bell_24h");
  if (due(now, end - 2 * DAY)) dueKinds.push("email_2d");
  return dueKinds;
}

export function trialReminderScheduleKey(end: Date) {
  return end.toISOString();
}

export function trialReminderTemplate(kind: TrialReminderKind) {
  return kind === "email_2d" ? TRIAL_ENDING_EMAIL_TEMPLATE : TRIAL_ENDING_BELL_TEMPLATE;
}

export function trialReminderChannel(kind: TrialReminderKind): "email" | "in_app" {
  return kind === "email_2d" ? "email" : "in_app";
}

/** Skip when access no longer depends on the trial. */
export function shouldSendTrialReminder(input: {
  complimentaryAccess?: boolean | null;
  memberStatus?: string | null;
  membership?: { active: boolean; kind: string; current_period_end?: string | null } | null;
  now?: Date;
}): boolean {
  if (input.complimentaryAccess === true) return false;
  if (input.memberStatus === "full") return false;
  if (hasPaidMembership(input.membership, input.now)) return false;
  return true;
}

export function trialEndingEmailNotice(input: {
  displayName?: string | null;
  membershipUrl?: string;
}): EventNotice {
  const name = firstNameFromDisplayName(input.displayName);
  const href = input.membershipUrl ?? `${PRODUCTION_ORIGIN}${TRIAL_ENDING_LINK}`;
  return {
    subject: "Your free trial ends in 2 days",
    paragraphs: [
      `Hi ${name}, your OneWorld Family free trial ends in 2 days.`,
      "If you would like to keep full access, you can choose a membership before it ends.",
    ],
    links: [{ label: "View membership", href }],
    kumoji: true,
    mood: "warm",
  };
}

export function trialEndingBellCopy() {
  return {
    title: "Your free trial ends tomorrow",
    body: "Your free trial ends in 24 hours. Visit membership if you would like to continue with full access.",
    link: TRIAL_ENDING_LINK,
  };
}

/** True when the trial end falls inside the scan horizon and is still ahead. */
export function trialEndInReminderHorizon(end: Date | null, now = new Date()) {
  if (!end) return false;
  const t = end.getTime();
  const n = now.getTime();
  return Number.isFinite(t) && t > n && t - n <= TRIAL_REMINDER_HORIZON_MS;
}

export function resolveTrialEndForReminder(
  trialStartedAt: string | null | undefined,
  trialEndsAt?: string | null,
) {
  return trialEndDate(trialStartedAt, trialEndsAt);
}

/** Staff (admin + moderator) email — sent alongside the member's 2-day email. */
export const TRIAL_ENDING_STAFF_TEMPLATE = "trial_ending_staff_alert_2d";

export function trialEndingStaffRecipientKey(staffId: string, memberId: string) {
  return `${staffId}:${memberId}`;
}

export function trialEndingStaffNotice(input: {
  memberName?: string | null;
  memberEmail?: string | null;
  end: Date;
  adminUrl?: string;
}): EventNotice {
  const name = input.memberName?.trim() || "A member";
  const when = input.end.toUTCString().replace(" GMT", " UTC");
  const href = input.adminUrl ?? `${PRODUCTION_ORIGIN}/admin`;
  return {
    subject: `Trial ending in 2 days: ${name}`,
    paragraphs: [
      `${name}${input.memberEmail ? ` (${input.memberEmail})` : ""} has a free trial that ends on ${when}.`,
      "This could be a good moment to reach out personally and ask whether they would like to continue, or whether their trial should be extended.",
      "You can extend the trial from the admin panel.",
    ],
    links: [{ label: "Open admin panel", href }],
    kumoji: false,
    mood: "warm",
  };
}
