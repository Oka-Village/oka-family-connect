import { describe, expect, it } from "vitest";
import { formatEventTimeDual, resolveEmailTimezone, validZone } from "./event-time";

describe("resolveEmailTimezone for RSVP confirmation copy", () => {
  it("prefers the stored profile zone over a device override", () => {
    expect(resolveEmailTimezone("Asia/Dhaka", "Asia/Bangkok")).toBe("Asia/Dhaka");
  });
  it("falls back to a valid device override when the profile zone is missing", () => {
    expect(resolveEmailTimezone(null, "Asia/Dhaka")).toBe("Asia/Dhaka");
    expect(resolveEmailTimezone(undefined, "Asia/Jerusalem")).toBe("Asia/Jerusalem");
  });
  it("rejects invalid override zones so host-only copy remains", () => {
    expect(resolveEmailTimezone(null, "Not/AZone")).toBeNull();
    expect(validZone("Not/AZone")).toBeNull();
  });
});

describe("host-primary and viewer-local event times", () => {
  const start = "2026-11-20T00:00:00Z";
  it("keeps New York host time primary and converts to Dhaka", () => {
    const result = formatEventTimeDual(start, null, "America/New_York", "Asia/Dhaka");
    expect(result.primary).toBe("7:00 PM");
    expect(result.local).toBe("Fri, Nov 20, 6:00 AM · your time");
  });
  it("omits matching timezone duplicates", () => {
    expect(formatEventTimeDual(start, null, "Asia/Dhaka", "Asia/Dhaka").local).toBeNull();
  });
  it("omits local time before the device timezone is known", () => {
    expect(formatEventTimeDual(start, null, "America/New_York").local).toBeNull();
  });
  it("shows the previous local date", () => {
    expect(formatEventTimeDual(start, null, "Asia/Dhaka", "America/New_York").local).toBe("Thu, Nov 19, 7:00 PM · your time");
  });
  it("converts both ends of a session", () => {
    expect(formatEventTimeDual(start, "2026-11-20T01:30:00Z", "America/New_York", "Asia/Dhaka").local).toBe("Fri, Nov 20, 6:00 AM – 7:30 AM · your time");
  });
  it("uses the daylight-saving offset at the event date", () => {
    expect(formatEventTimeDual("2026-07-20T23:00:00Z", null, "America/New_York", "Asia/Dhaka").primary).toBe("7:00 PM");
  });
  it("labels end dates when the session crosses midnight locally", () => {
    expect(formatEventTimeDual("2026-11-20T17:00:00Z", "2026-11-20T19:00:00Z", "America/New_York", "Asia/Dhaka").local).toBe("11:00 PM – Sat, Nov 21, 1:00 AM · your time");
  });
  it("does not repeat the date for same-day conversions", () => {
    expect(formatEventTimeDual("2026-11-20T12:00:00Z", null, "America/New_York", "Asia/Dhaka").local).toBe("6:00 PM · your time");
  });
  it("labels the secondary host time with its timezone", () => {
    expect(formatEventTimeDual("2026-12-03T12:40:00Z", "2026-12-03T13:00:00Z", "Asia/Kolkata", "Asia/Jerusalem").host)
      .toBe("6:10 PM – 6:30 PM · host time (Asia/Kolkata)");
  });
  it("uses UTC for missing host zones and ignores invalid viewer zones", () => {
    expect(formatEventTimeDual(start, null, null, "invalid")).toEqual({ primary: "12:00 AM", host: "12:00 AM · host time (UTC)", local: null });
  });
});