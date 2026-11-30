import { describe, expect, it } from "vitest";

import {
  STAFF_MAIL_FROM,
  STAFF_MAIL_REPLY_TO,
  buildStaffNotice,
  parseReplyToEmails,
  staffCampaignScheduleKey,
  staffForceScheduleKey,
  substituteStaffMailBody,
} from "@/lib/staff-mail";

describe("staff mail constants", () => {
  it("sends from hello@ and replies to both Liran and Cynara", () => {
    expect(STAFF_MAIL_FROM).toContain("hello@oneworldfamily.app");
    expect(STAFF_MAIL_REPLY_TO).toEqual(["liran@okavillage.com", "cynara@okavillage.com"]);
  });
});

describe("staff mail notice", () => {
  it("personalizes every firstName token in the subject for each recipient", () => {
    const copy = { subject: "Welcome {{firstName}} ♡ — {{firstName}}", body: "Hi {{firstName}}," };
    expect(buildStaffNotice({ ...copy, firstName: "md" }).subject).toBe("Welcome md ♡ — md");
    expect(buildStaffNotice({ ...copy, firstName: "Fabia" }).subject).toBe("Welcome Fabia ♡ — Fabia");
  });

  it("personalizes test subjects without removing the test prefix", () => {
    expect(buildStaffNotice({ subject: "[Test] Welcome {{firstName}}", body: "Hi", firstName: "md" }).subject).toBe("[Test] Welcome md");
  });

  it("uses the name literally rather than interpreting replacement characters", () => {
    expect(buildStaffNotice({ subject: "Hi {{firstName}}", body: "Hello {{firstName}}", firstName: "$&" })).toMatchObject({
      subject: "Hi $&",
      paragraphs: ["Hello $&"],
    });
  });

  it("substitutes firstName and splits blank-line paragraphs", () => {
    const notice = buildStaffNotice({
      subject: "Good news",
      body: "Hi {{firstName}},\n\nWe launched.\n\nSee you soon.",
      firstName: "Ada",
    });
    expect(notice.subject).toBe("Good news");
    expect(notice.paragraphs).toEqual(["Hi Ada,", "We launched.", "See you soon."]);
    expect(notice.kumoji).toBe(true);
    expect(notice.mood).toBe("warm");
  });

  it("leaves a greeting when the body is empty after trim", () => {
    expect(substituteStaffMailBody("Hello {{firstName}}", "Noor")).toBe("Hello Noor");
    expect(buildStaffNotice({ subject: "Hi", body: "   ", firstName: "Noor" }).paragraphs).toEqual(["Hi Noor,"]);
  });
});

describe("staff mail schedule keys", () => {
  it("keeps All Members keys stable for the same copy", () => {
    expect(staffCampaignScheduleKey("A", "B")).toBe(staffCampaignScheduleKey("A", "B"));
    expect(staffCampaignScheduleKey("A", "B")).not.toBe(staffCampaignScheduleKey("A", "C"));
  });

  it("uses a force prefix for Selected Members re-sends", () => {
    expect(staffForceScheduleKey("run-1")).toBe("staff:force:run-1");
  });

  it("uses custom Reply-To addresses, falling back to defaults when empty", () => {
    expect(parseReplyToEmails("a@x.com, B@y.org")).toEqual({ ok: true, emails: ["a@x.com", "b@y.org"] });
    expect(parseReplyToEmails("  ")).toEqual({ ok: true, emails: [...STAFF_MAIL_REPLY_TO] });
  });

  it("rejects invalid Reply-To addresses", () => {
    expect(parseReplyToEmails("a@x.com, nope")).toEqual({ ok: false, invalid: ["nope"] });
  });
});
