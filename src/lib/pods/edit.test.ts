import { describe, expect, it } from "vitest";
import { canEditPod, encounterTopic, podEditSchema, podLocalTime, podUtcTime } from "./edit";

const input = {
  podId: "a8fe1443-eebb-4f78-933d-aaae7d0dc7a5", title: "Our pod", description: null,
  timezone: "Asia/Kolkata", meetUrl: null,
  encounters: [1, 2, 3].map((index) => ({
    id: `00000000-0000-4000-8000-00000000000${index}`, topic: `Topic ${index}`,
    startsAt: "2026-12-01T12:40:00.000Z", endsAt: null,
  })),
};

describe("pod editing", () => {
  it("allows the pod host", () => { expect(canEditPod("host", "host", false)).toBe(true); });
  it("allows admins", () => { expect(canEditPod("host", "admin", true)).toBe(true); });
  it("denies unrelated members and signed-out callers", () => {
    expect(canEditPod("host", "member", false)).toBe(false);
    expect(canEditPod("host", null, true)).toBe(false);
  });
  it("requires all three existing distinct sessions", () => {
    expect(podEditSchema.safeParse(input).success).toBe(true);
    expect(podEditSchema.safeParse({ ...input, encounters: input.encounters.slice(0, 2) }).success).toBe(false);
    expect(podEditSchema.safeParse({ ...input, encounters: Array(3).fill(input.encounters[0]) }).success).toBe(false);
  });
  it("never accepts ownership, publication or seats in the saved payload", () => {
    const parsed = podEditSchema.parse({ ...input, host_id: "attacker", created_by: "attacker", status: "published", capacity_members: 99 });
    expect(parsed).not.toHaveProperty("host_id");
    expect(parsed).not.toHaveProperty("created_by");
    expect(parsed).not.toHaveProperty("status");
    expect(parsed).not.toHaveProperty("capacity_members");
  });
  it("keeps 6:10 PM India time at 12:40 UTC regardless of browser timezone", () => {
    expect(podLocalTime("2026-12-01T12:40:00Z", "Asia/Kolkata")).toBe("2026-12-01T18:10:00");
    expect(podUtcTime("2026-12-01T18:10", "Asia/Kolkata")).toBe("2026-12-01T12:40:00.000Z");
  });
  it("rejects nonexistent daylight-saving times", () => {
    expect(() => podUtcTime("2027-03-14T02:30", "America/New_York")).toThrow();
  });
  it("requires a valid timezone and end after start", () => {
    expect(podEditSchema.safeParse({ ...input, timezone: "Invalid/Zone" }).success).toBe(false);
    expect(podEditSchema.safeParse({ ...input, encounters: input.encounters.map((enc) => ({ ...enc, endsAt: enc.startsAt })) }).success).toBe(false);
  });
  it("rejects non-web meeting links", () => {
    expect(podEditSchema.safeParse({ ...input, meetUrl: "javascript:alert(1)" }).success).toBe(false);
  });
  it("retains existing topic text when pre-filling", () => {
    expect(encounterTopic("Our pod · Encounter 2: Appreciation")).toBe("Appreciation");
  });
});