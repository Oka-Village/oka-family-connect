import { describe, expect, it } from "vitest";

import { monthDayKey } from "./daily-reminders";

describe("monthDayKey", () => {
  it("formats ordinary dates as MM-DD", () => {
    expect(monthDayKey(new Date(2026, 0, 1))).toBe("01-01");
    expect(monthDayKey(new Date(2026, 11, 31))).toBe("12-31");
    expect(monthDayKey(new Date(2026, 10, 29))).toBe("11-29");
  });

  it("maps Feb 29 to 02-28 so leap days reuse the plan row", () => {
    expect(monthDayKey(new Date(2028, 1, 29))).toBe("02-28");
  });

  it("keeps Feb 28 as 02-28", () => {
    expect(monthDayKey(new Date(2026, 1, 28))).toBe("02-28");
  });
});
