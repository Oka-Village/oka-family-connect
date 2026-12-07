import { describe, expect, it } from "vitest";

import { currentQuarter, daysUntilQuarterLock, groupByQuarter, isQuarterLocked, quarterForMonth } from "./quarters";

describe("quarterly contributor payouts", () => {
  it("Q1 locks March 31 and pays April 20", () => {
    const q = quarterForMonth("2027-02");
    expect(q.id).toBe("2027-Q1");
    expect(q.months).toEqual(["2027-01", "2027-02", "2027-03"]);
    expect(q.lockIso).toBe("2027-03-31");
    expect(q.payoutIso).toBe("2027-04-20");
  });

  it("Q2 locks June 30 and pays July 20; Q3 locks Sep 30 and pays Oct 20", () => {
    expect(quarterForMonth("2027-04").lockIso).toBe("2027-06-30");
    expect(quarterForMonth("2027-04").payoutIso).toBe("2027-07-20");
    expect(quarterForMonth("2027-09").lockIso).toBe("2027-09-30");
    expect(quarterForMonth("2027-09").payoutIso).toBe("2027-10-20");
  });

  it("Q4 locks December 31 and pays January 20 of the next year", () => {
    const q = quarterForMonth("2026-12");
    expect(q.lockIso).toBe("2026-12-31");
    expect(q.payoutIso).toBe("2027-01-20");
  });

  it("stays provisional until the quarter's last day has passed", () => {
    const q = quarterForMonth("2027-03");
    expect(isQuarterLocked(q, new Date("2027-03-31T23:00:00Z"))).toBe(false);
    expect(isQuarterLocked(q, new Date("2027-04-01T00:00:01Z"))).toBe(true);
  });

  it("counts days left until lock", () => {
    const now = new Date("2026-12-07T08:00:00Z");
    expect(currentQuarter(now).id).toBe("2026-Q4");
    expect(daysUntilQuarterLock(currentQuarter(now), now)).toBe(25);
  });

  it("adds up three months of points and amounts into one quarter", () => {
    const [q] = groupByQuarter(
      [
        { periodMonth: "2027-01", points: 20, allocatedCents: 4000 },
        { periodMonth: "2027-02", points: 25, allocatedCents: 5000 },
        { periodMonth: "2027-03", points: 15, allocatedCents: 3000 },
      ],
      new Date("2027-02-10T00:00:00Z"),
    );
    expect(q?.points).toBe(60);
    expect(q?.allocatedCents).toBe(12000);
    expect(q?.locked).toBe(false);
  });
});
