import { describe, expect, it } from "vitest";
import { noticeText } from "./event-notifications";
import {
  TRIAL_ENDING_BELL_TEMPLATE,
  TRIAL_ENDING_EMAIL_TEMPLATE,
  TRIAL_ENDING_LINK,
  dueTrialReminders,
  shouldSendTrialReminder,
  trialEndingBellCopy,
  trialEndingEmailNotice,
  trialEndInReminderHorizon,
  trialReminderChannel,
  trialReminderScheduleKey,
  trialReminderTemplate,
} from "./trial-reminders";

const end = new Date("2026-12-20T09:00:00.000Z");

describe("dueTrialReminders", () => {
  it("sends email inside the two-day twelve-hour window", () => {
    const now = new Date("2026-12-18T12:00:00.000Z");
    expect(dueTrialReminders({ now, end })).toEqual(["email_2d"]);
  });

  it("sends the bell inside the day-before twelve-hour window", () => {
    const now = new Date("2026-12-19T12:00:00.000Z");
    expect(dueTrialReminders({ now, end })).toEqual(["bell_24h"]);
  });

  it("does not send either reminder before its window opens", () => {
    const now = new Date("2026-12-17T08:00:00.000Z");
    expect(dueTrialReminders({ now, end })).toEqual([]);
  });

  it("does not use a window more than twelve hours late", () => {
    expect(dueTrialReminders({ now: new Date("2026-12-18T22:00:00.000Z"), end })).toEqual([]);
    expect(dueTrialReminders({ now: new Date("2026-12-19T22:00:00.000Z"), end })).toEqual([]);
  });

  it("skips reminders once the trial has already ended", () => {
    expect(dueTrialReminders({ now: new Date("2026-12-20T10:00:00.000Z"), end })).toEqual([]);
  });
});

describe("trial reminder identity and copy", () => {
  it("maps kinds to delivery templates and channels", () => {
    expect(trialReminderTemplate("email_2d")).toBe(TRIAL_ENDING_EMAIL_TEMPLATE);
    expect(trialReminderTemplate("bell_24h")).toBe(TRIAL_ENDING_BELL_TEMPLATE);
    expect(trialReminderChannel("email_2d")).toBe("email");
    expect(trialReminderChannel("bell_24h")).toBe("in_app");
    expect(trialReminderScheduleKey(end)).toBe("2026-12-20T09:00:00.000Z");
  });

  it("builds warm membership copy for email and bell", () => {
    const notice = trialEndingEmailNotice({ displayName: "Ada Lovelace" });
    expect(notice.subject).toBe("Your free trial ends in 2 days");
    expect(notice.paragraphs[0]).toContain("Hi Ada");
    expect(notice.links[0]?.href).toContain(TRIAL_ENDING_LINK);
    expect(noticeText(notice)).toContain("View membership");

    const bell = trialEndingBellCopy();
    expect(bell.link).toBe(TRIAL_ENDING_LINK);
    expect(bell.title).toContain("tomorrow");
  });

  it("skips members who already have lasting access", () => {
    expect(shouldSendTrialReminder({ complimentaryAccess: true })).toBe(false);
    expect(shouldSendTrialReminder({ memberStatus: "full" })).toBe(false);
    expect(shouldSendTrialReminder({
      membership: { active: true, kind: "founding", current_period_end: null },
    })).toBe(false);
    expect(shouldSendTrialReminder({
      membership: { active: true, kind: "monthly", current_period_end: "2026-12-25T00:00:00.000Z" },
      now: new Date("2026-12-18T00:00:00.000Z"),
    })).toBe(false);
    expect(shouldSendTrialReminder({ memberStatus: "limited" })).toBe(true);
  });

  it("keeps ends inside the scan horizon", () => {
    const now = new Date("2026-12-18T09:00:00.000Z");
    expect(trialEndInReminderHorizon(end, now)).toBe(true);
    expect(trialEndInReminderHorizon(new Date("2026-12-25T09:00:00.000Z"), now)).toBe(false);
    expect(trialEndInReminderHorizon(new Date("2026-12-17T09:00:00.000Z"), now)).toBe(false);
  });
});

import { trialEndingStaffNotice, trialEndingStaffRecipientKey } from "./trial-reminders";

describe("trial ending staff alert", () => {
  it("names the member and links to the admin panel", () => {
    const notice = trialEndingStaffNotice({
      memberName: "Ada Lovelace",
      memberEmail: "ada@example.com",
      end: new Date("2026-12-20T09:00:00.000Z"),
    });
    expect(notice.subject).toBe("Trial ending in 2 days: Ada Lovelace");
    expect(noticeText(notice)).toContain("ada@example.com");
    expect(notice.links[0]?.href).toMatch(/\/admin$/);
  });

  it("keys each staff member separately per member", () => {
    expect(trialEndingStaffRecipientKey("s1", "m1")).not.toBe(trialEndingStaffRecipientKey("s2", "m1"));
  });
});
