import { firstNameFromDisplayName, type EventNotice } from "@/lib/event-notifications";

export const STAFF_MAIL_FROM = "One World Family <hello@oneworldfamily.app>";
export const STAFF_MAIL_REPLY_TO = ["liran@okavillage.com", "cynara@okavillage.com"] as const;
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
