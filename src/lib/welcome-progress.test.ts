import { describe, expect, it } from "vitest";
import { completeWelcome, hasCompletedWelcome } from "./welcome-progress";

describe("optional welcome progress", () => {
  it("shows once per member after completion or skip", () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    expect(hasCompletedWelcome(storage, "member-a")).toBe(false);
    completeWelcome(storage, "member-a");
    expect(hasCompletedWelcome(storage, "member-a")).toBe(true);
    expect(hasCompletedWelcome(storage, "member-b")).toBe(false);
  });
  it("does not block closing when storage is disabled", () => {
    expect(() => completeWelcome({ setItem: () => { throw new Error("blocked"); } }, "member-a")).not.toThrow();
    expect(hasCompletedWelcome({ getItem: () => { throw new Error("blocked"); } }, "member-a")).toBe(false);
  });
});