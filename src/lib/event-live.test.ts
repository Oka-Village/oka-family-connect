import { describe, expect, it } from "vitest";
import {
  compareActiveEvents,
  DEFAULT_LIVE_WINDOW_MS,
  eventEffectiveEndMs,
  isEventLive,
  isEventPast,
  isEventStillActive,
} from "./event-live";

const NOW = Date.parse("2026-11-23T12:00:00.000Z");

describe("event-live", () => {
  it("uses ends_at when present, otherwise start + 2h", () => {
    expect(eventEffectiveEndMs({ starts_at: "2026-11-23T11:00:00.000Z", ends_at: "2026-11-23T13:30:00.000Z" }))
      .toBe(Date.parse("2026-11-23T13:30:00.000Z"));
    expect(eventEffectiveEndMs({ starts_at: "2026-11-23T11:00:00.000Z", ends_at: null }))
      .toBe(Date.parse("2026-11-23T11:00:00.000Z") + DEFAULT_LIVE_WINDOW_MS);
  });

  it("is live only after start and before effective end", () => {
    const live = { starts_at: "2026-11-23T11:30:00.000Z", ends_at: "2026-11-23T12:30:00.000Z" };
    expect(isEventLive(live, NOW)).toBe(true);
    expect(isEventLive({ ...live, starts_at: "2026-11-23T12:01:00.000Z" }, NOW)).toBe(false);
    expect(isEventLive({ ...live, ends_at: "2026-11-23T11:59:00.000Z" }, NOW)).toBe(false);
  });

  it("keeps null-ends sessions active for the 2h window", () => {
    const open = { starts_at: "2026-11-23T11:00:00.000Z", ends_at: null };
    expect(isEventLive(open, NOW)).toBe(true);
    expect(isEventStillActive(open, NOW)).toBe(true);
    expect(isEventPast(open, NOW)).toBe(false);
    expect(isEventLive(open, NOW + DEFAULT_LIVE_WINDOW_MS)).toBe(false);
    expect(isEventPast(open, NOW + DEFAULT_LIVE_WINDOW_MS)).toBe(true);
  });

  it("sorts live sessions ahead of later starts", () => {
    const live = { starts_at: "2026-11-23T11:00:00.000Z", ends_at: "2026-11-23T13:00:00.000Z" };
    const next = { starts_at: "2026-11-23T14:00:00.000Z", ends_at: null };
    expect([next, live].sort((a, b) => compareActiveEvents(a, b, NOW)).map((e) => e.starts_at))
      .toEqual([live.starts_at, next.starts_at]);
  });
});
