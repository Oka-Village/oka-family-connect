import { describe, expect, it } from "vitest";

import {
  detectMeetingPlatform,
  isRiversideGuestLink,
  meetingPlatformLabel,
  rangesOverlap,
} from "./event-studio";

describe("detectMeetingPlatform", () => {
  it("detects Zoom hosts", () => {
    expect(detectMeetingPlatform("https://zoom.us/j/123")).toBe("zoom");
    expect(detectMeetingPlatform("https://us02web.zoom.us/j/123")).toBe("zoom");
  });

  it("detects Google Meet", () => {
    expect(detectMeetingPlatform("https://meet.google.com/abc-defg-hij")).toBe("google_meet");
  });

  it("falls back to other for unknown or invalid URLs", () => {
    expect(detectMeetingPlatform("https://riverside.com/studio/oka-studio-1/hzmn-rvgi")).toBe("other");
    expect(detectMeetingPlatform("https://example.com/meet")).toBe("other");
    expect(detectMeetingPlatform("not-a-url")).toBe("other");
  });
});

describe("meetingPlatformLabel", () => {
  it("labels known platforms", () => {
    expect(meetingPlatformLabel("riverside")).toBe("Riverside");
    expect(meetingPlatformLabel("zoom")).toBe("Zoom");
    expect(meetingPlatformLabel("google_meet")).toBe("Google Meet");
    expect(meetingPlatformLabel("other")).toBe("Other");
    expect(meetingPlatformLabel(null)).toBeNull();
  });
});

describe("isRiversideGuestLink", () => {
  it("recognizes Riverside studio guest URLs", () => {
    expect(isRiversideGuestLink("https://riverside.com/studio/oka-studio-1/hzmn-rvgi")).toBe(true);
    expect(isRiversideGuestLink("https://riverside.com/studio/prabodh-prem/mgbc-oaym")).toBe(true);
    expect(isRiversideGuestLink("https://www.riverside.com/studio/anati-bloch/bwhh-eyov")).toBe(true);
    expect(isRiversideGuestLink("https://zoom.us/j/123")).toBe(false);
    expect(isRiversideGuestLink(null)).toBe(false);
  });
});

describe("rangesOverlap (half-open)", () => {
  const two = "2026-06-01T14:00:00.000Z";
  const three = "2026-06-01T15:00:00.000Z";
  const threeThirty = "2026-06-01T15:30:00.000Z";
  const four = "2026-06-01T16:00:00.000Z";
  const twoThirty = "2026-06-01T14:30:00.000Z";

  it("allows adjacent ranges that only touch at the boundary", () => {
    expect(rangesOverlap(two, three, three, four)).toBe(false);
  });

  it("blocks overlapping ranges", () => {
    expect(rangesOverlap(two, three, twoThirty, threeThirty)).toBe(true);
  });
});
