import { describe, expect, it } from "vitest";

import {
  isValidNotificationEmail,
  normalizeNotificationEmail,
  preferNotificationEmail,
} from "./notification-email";

describe("notification-email", () => {
  it("normalizes blank values to null", () => {
    expect(normalizeNotificationEmail(null)).toBeNull();
    expect(normalizeNotificationEmail(undefined)).toBeNull();
    expect(normalizeNotificationEmail("")).toBeNull();
    expect(normalizeNotificationEmail("   ")).toBeNull();
    expect(normalizeNotificationEmail("  shabsyws@gmail.com  ")).toBe("shabsyws@gmail.com");
  });

  it("validates a simple email shape", () => {
    expect(isValidNotificationEmail("shabsyws@gmail.com")).toBe(true);
    expect(isValidNotificationEmail("  a@b.co ")).toBe(true);
    expect(isValidNotificationEmail("not-an-email")).toBe(false);
    expect(isValidNotificationEmail("a@b")).toBe(false);
    expect(isValidNotificationEmail("")).toBe(false);
  });

  it("prefers a valid override and ignores invalid ones", () => {
    expect(preferNotificationEmail("shabsyws@gmail.com")).toBe("shabsyws@gmail.com");
    expect(preferNotificationEmail("  shabsyws@gmail.com ")).toBe("shabsyws@gmail.com");
    expect(preferNotificationEmail(null)).toBeNull();
    expect(preferNotificationEmail("")).toBeNull();
    expect(preferNotificationEmail("not-valid")).toBeNull();
  });
});
