import { describe, expect, it } from "vitest";
import { profileContactSchema, requiredProfileContactSchema } from "./profile-contact";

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

describe("required profile contact", () => {
  it("rejects empty or whitespace-only contact", () => {
    expect(requiredProfileContactSchema.safeParse("").success).toBe(false);
    expect(requiredProfileContactSchema.safeParse("   ").success).toBe(false);
  });
  it("preserves supplied contact details after trimming", () => {
    expect(requiredProfileContactSchema.parse("  +880 1700000000  ")).toBe("+880 1700000000");
  });
  it("rejects values exceeding the database limit", () => {
    expect(requiredProfileContactSchema.safeParse("a".repeat(201)).success).toBe(false);
  });
});
