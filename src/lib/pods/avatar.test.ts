import { describe, expect, it } from "vitest";
import { podAvatarUrl } from "./avatar";

describe("pod facilitator avatars", () => {
  it("preserves signed photo URLs instead of mapping them to illustration paths", () => {
    const url = "https://images.example.test/storage/v1/object/sign/avatars/member/photo.jpeg?token=test";
    expect(podAvatarUrl(url)).toBe(url);
  });
  it("does not render an unsigned private storage path as an illustration", () => {
    expect(podAvatarUrl("b77d/1791563514023-IMG_6055.jpeg")).toBeNull();
  });
  it("retains local illustrations and permits a missing photo fallback", () => {
    expect(podAvatarUrl("ana")).toBe("/pods/avatars/ana.svg");
    expect(podAvatarUrl(null)).toBeNull();
  });
});