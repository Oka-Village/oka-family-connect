import { describe, expect, it } from "vitest";
import { canAccessMemberRoute, isFullMember, ownEditTarget, ownEventViewTarget } from "./member-access";

describe("membership soft launch", () => {
  it("keeps existing full members full before launch", () => {
    expect(isFullMember({ member_status: "full" }, new Date("2026-10-23T08:29:00Z"))).toBe(true);
  });
  it("keeps limited members limited until December 1", () => {
    expect(isFullMember({ member_status: "limited" }, new Date("2026-11-30T23:59:59.999Z"), true)).toBe(false);
  });
  it("opens paid limited access on December 1, 2026 at midnight UTC", () => {
    expect(isFullMember({ member_status: "limited" }, new Date("2026-12-01T00:00:00Z"), true)).toBe(true);
    expect(isFullMember({ member_status: "limited" }, new Date("2027-01-01T00:00:00Z"), true)).toBe(true);
  });
  it("never opens unpaid limited access by date alone", () => {
    expect(isFullMember({ member_status: "limited" }, new Date("2026-12-01T00:00:00Z"), false)).toBe(false);
    expect(isFullMember({ member_status: "limited" }, new Date("2027-01-01T00:00:00Z"))).toBe(false);
  });
  it("does not grant access without a profile", () => {
    expect(isFullMember(null, new Date("2026-12-01T00:00:00Z"))).toBe(false);
  });
  it.each(["/home/reflection", "/home/inspiration", "/home/appreciation", "/home/reflection/past", "/directory", "/members", "/members/example", "/stays", "/sessions", "/collections", "/credits"])("blocks limited browsing at %s", (path) => {
    expect(canAccessMemberRoute(path, false)).toBe(false);
  });
  it.each(["/profile", "/onboarding", "/home", "/welcome", "/skills/new", "/houses/new", "/events/new", "/affiliate", "/earnings", "/privacy", "/terms", "/open-accounting"])("allows limited contribution at %s", (path) => {
    expect(canAccessMemberRoute(path, false)).toBe(true);
  });
  it.each(["/skills/edit/own", "/houses/edit/own", "/events/edit/own"])("allows only owned limited edits at %s", (path) => {
    expect(canAccessMemberRoute(path, false, true)).toBe(true);
    expect(canAccessMemberRoute(path, false, false)).toBe(false);
    expect(ownEditTarget(path)?.id).toBe("own");
  });
  it("lets a limited member open only an event they created or host", () => {
    expect(canAccessMemberRoute("/events/own-gathering", false, true)).toBe(true);
    expect(ownEventViewTarget("/events/own-gathering")?.id).toBe("own-gathering");
    expect(ownEventViewTarget("/events/new")).toBeNull();
    expect(ownEventViewTarget("/events")).toBeNull();
  });
  it("lets a limited member open only an event they were invited to", () => {
    expect(canAccessMemberRoute("/events/invited-gathering", false, false, true)).toBe(true);
    expect(canAccessMemberRoute("/events/any-gathering", false, false, false)).toBe(true);
    expect(canAccessMemberRoute("/events", false)).toBe(true);
    expect(canAccessMemberRoute("/events/edit/invited-gathering", false, false, true)).toBe(false);
    expect(canAccessMemberRoute("/home", false, false, true)).toBe(true);
  });
  it.each(["/skills", "/houses", "/skills/example", "/houses/example"])("lets every member browse skills and homes at %s", (path) => {
    expect(canAccessMemberRoute(path, false, false)).toBe(true);
  });
  it("leaves full members and staff unrestricted", () => {
    expect(canAccessMemberRoute("/home", true)).toBe(true);
    expect(canAccessMemberRoute("/admin", true)).toBe(true);
  });
});
import { canAccessMemberRoute as canAccessDay } from "./member-access";
import { paymentRedirect as redirectDay } from "./membership";
import { test as dayTest, expect as dayExpect } from "vitest";
dayTest("limited members can open a calendar day list", () => {
  dayExpect(canAccessDay("/events/day/2026-11-20", false)).toBe(true);
  dayExpect(redirectDay("/events/day/2026-11-20", false, false, "none" as never)).toBeNull();
});
dayTest("limited members can open an event review form", () => {
  dayExpect(canAccessDay("/events/abc-123/review", false)).toBe(true);
  dayExpect(redirectDay("/events/abc-123/review", false, false, "none" as never)).toBeNull();
});
