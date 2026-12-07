import { describe, expect, it } from "vitest";
import { profileContactSchema, requiredProfileContactSchema, sanitizePhoneInput } from "./profile-contact";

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
  it("rejects alphabetic text instead of treating it as a phone number", () => {
    expect(requiredProfileContactSchema.safeParse("sdsdsfa").success).toBe(false);
    expect(requiredProfileContactSchema.safeParse("+880 1700000000abc").success).toBe(false);
  });
  it("requires a country code and a valid international digit length", () => {
    expect(requiredProfileContactSchema.safeParse("1700000000").success).toBe(false);
    expect(requiredProfileContactSchema.safeParse("+123").success).toBe(false);
    expect(requiredProfileContactSchema.safeParse("+1234567890123456").success).toBe(false);
    expect(requiredProfileContactSchema.safeParse("+1 (415) 555-0123").success).toBe(true);
  });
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

describe("phone input filtering", () => {
  it("removes typed letters", () => {
    expect(sanitizePhoneInput("sdsdsfa")).toBe("");
  });
  it("removes pasted text while preserving the number and formatting", () => {
    expect(sanitizePhoneInput("Call +1 (415) 555-0123!")).toBe(" +1 (415) 555-0123");
    expect(sanitizePhoneInput("+880 1700000000")).toBe("+880 1700000000");
  });
});
