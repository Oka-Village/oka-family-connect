import { describe, expect, it } from "vitest";
import { profileContactSchema } from "./profile-contact";

describe("optional profile contact", () => {
  it("accepts an empty contact without requiring a value", () => {
    expect(profileContactSchema.parse("")).toBeNull();
    expect(profileContactSchema.parse("   ")).toBeNull();
  });
  it("preserves supplied contact details after trimming", () => {
    expect(profileContactSchema.parse("  +880 1700000000  ")).toBe("+880 1700000000");
  });
  it("rejects values exceeding the database limit", () => {
    expect(profileContactSchema.safeParse("a".repeat(201)).success).toBe(false);
  });
});