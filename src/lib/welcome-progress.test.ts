import { describe, expect, it } from "vitest";
import {
  completeWelcome,
  getHomeVisitCount,
  hasCompletedWelcome,
  recordHomeVisit,
  shouldOfferWelcome,
} from "./welcome-progress";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

describe("optional welcome progress", () => {
  it("shows once per member after completion or skip", () => {
    const storage = memoryStorage();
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

describe("home visit counting", () => {
  it("increments once per browser session", () => {
    const persistent = memoryStorage();
    const session = memoryStorage();
    expect(recordHomeVisit(persistent, session, "member-a")).toBe(1);
    expect(recordHomeVisit(persistent, session, "member-a")).toBe(1);
    expect(getHomeVisitCount(persistent, "member-a")).toBe(1);

    const nextSession = memoryStorage();
    expect(recordHomeVisit(persistent, nextSession, "member-a")).toBe(2);
    expect(getHomeVisitCount(persistent, "member-a")).toBe(2);
  });

  it("keeps members' visit counts separate", () => {
    const persistent = memoryStorage();
    const session = memoryStorage();
    expect(recordHomeVisit(persistent, session, "member-a")).toBe(1);
    expect(recordHomeVisit(persistent, session, "member-b")).toBe(1);
    expect(getHomeVisitCount(persistent, "member-a")).toBe(1);
    expect(getHomeVisitCount(persistent, "member-b")).toBe(1);
  });

  it("does not throw when storage is disabled", () => {
    const blocked = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
    };
    expect(getHomeVisitCount(blocked, "member-a")).toBe(0);
    expect(recordHomeVisit(blocked, blocked, "member-a")).toBe(0);
  });
});

describe("shouldOfferWelcome", () => {
  it("offers only on the second visit when incomplete and without skills", () => {
    expect(shouldOfferWelcome({ visitCount: 1, completed: false, hasSkills: false })).toBe(false);
    expect(shouldOfferWelcome({ visitCount: 2, completed: false, hasSkills: false })).toBe(true);
    expect(shouldOfferWelcome({ visitCount: 3, completed: false, hasSkills: false })).toBe(true);
  });

  it("never offers after completion or when the member has skills", () => {
    expect(shouldOfferWelcome({ visitCount: 2, completed: true, hasSkills: false })).toBe(false);
    expect(shouldOfferWelcome({ visitCount: 2, completed: false, hasSkills: true })).toBe(false);
  });
});
