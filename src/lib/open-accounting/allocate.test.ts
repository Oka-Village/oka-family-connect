import { describe, expect, it } from "vitest";

import { nextPayout, payoutDateForEarnedMonth } from "./allocate";

describe("monthly Event Points payout schedule", () => {
  it("pays each earned month on the 20th of the following month", () => {
    expect(payoutDateForEarnedMonth(2026, 11)).toEqual({
      iso: "2026-12-20",
      label: "20 December 2026",
    });
    expect(nextPayout({ year: 2026, month: 12, day: 7 })).toEqual({
      iso: "2026-12-20",
      label: "20 December 2026",
      coversMonthId: "2026-11",
      coversLabel: "November 2026",
    });
  });
});
