import { firstNameFromDisplayName, type EventNotice } from "@/lib/event-notifications";

export const STAFF_MAIL_FROM = "One World Family <hello@oneworldfamily.app>";
export const STAFF_MAIL_REPLY_TO = ["liran@okavillage.com", "cynara@okavillage.com"] as const;
export const STAFF_MAIL_REPLY_TO_MAX = 10;
const EMAIL_RE = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/;

/** Parse a comma/space separated Reply-To list. Empty input falls back to the defaults. */
export function parseReplyToEmails(raw: string | readonly string[] | null | undefined):
  { ok: true; emails: string[] } | { ok: false; invalid: string[] } {
  const parts = (typeof raw === "string" ? raw.split(/[\s,;]+/) : [...(raw ?? [])])
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return { ok: true, emails: [...STAFF_MAIL_REPLY_TO] };
  const invalid = parts.filter((p) => !EMAIL_RE.test(p));
  if (invalid.length > 0) return { ok: false, invalid };
  const emails = [...new Set(parts)];
  if (emails.length > STAFF_MAIL_REPLY_TO_MAX) return { ok: false, invalid: emails.slice(STAFF_MAIL_REPLY_TO_MAX) };
  return { ok: true, emails };
}

export const STAFF_MAIL_TEMPLATE = "staff_campaign";
export const STAFF_MAIL_SELECTED_CAP = 500;

export type StaffMailMode = "all" | "selected";

/** Stable FNV-1a schedule key so All Members re-sends of the same copy skip already-sent people. */
export function staffCampaignScheduleKey(subject: string, body: string) {
  const raw = `${subject.trim()}\n${body.trim()}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `staff:${(hash >>> 0).toString(16)}`;
}

/** Fresh key so Selected Members always get a new delivery row. */
export function staffForceScheduleKey(runId: string) {
  return `staff:force:${runId}`;
}

export function staffTestScheduleKey(at = new Date()) {
  return `staff:test:${at.toISOString()}`;
}

export function substituteStaffMailBody(body: string, firstName: string) {
  return body.replaceAll("{{firstName}}", () => firstName);
}

/** Split staff-written body into notice paragraphs; blank lines become paragraph breaks. */
export function buildStaffNotice(input: { subject: string; body: string; firstName: string }): EventNotice {
  const filled = substituteStaffMailBody(input.body, input.firstName).trim();
  const paragraphs = filled
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  return {
    subject: substituteStaffMailBody(input.subject, input.firstName).trim(),
    paragraphs: paragraphs.length > 0 ? paragraphs : [`Hi ${input.firstName},`],
    links: [],
    kumoji: true,
    mood: "warm",
  };
}

export function staffMailFirstName(displayName: string | null | undefined) {
  return firstNameFromDisplayName(displayName ?? "there");
}
