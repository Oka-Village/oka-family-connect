import { describe, expect, it } from "vitest";
import { podCreateSchema } from "./create";

const input = {
  title: "One World Family Pod", timezone: "UTC",
  encounters: [1, 2, 3].map((index) => ({
    topic: `Encounter ${index}`, startsAt: "2026-12-10T12:00:00.000Z", endsAt: null,
  })),
};

describe("Pod creation cover requirement", () => {
  it("rejects missing, null, empty and whitespace-only covers", () => {
    expect(podCreateSchema.safeParse(input).success).toBe(false);
    for (const photoUrl of [null, "", "   "]) {
      expect(podCreateSchema.safeParse({ ...input, photoUrl }).success).toBe(false);
    }
  });
  it("accepts and retains the uploaded cover for the Pod and its encounters", () => {
    const photoUrl = "member-id/events/pod-cover.webp";
    expect(podCreateSchema.parse({ ...input, photoUrl }).photoUrl).toBe(photoUrl);
  });
});