import { describe, expect, it } from "vitest";
import { themeSubmitAction } from "./theme-submit";

describe("theme submissions", () => {
  it("clears an existing theme when its title is empty", () => {
    expect(themeSubmitAction("   ", true)).toBe("clear");
  });
  it("prevents creating a theme with an empty title", () => {
    expect(themeSubmitAction("", false)).toBe("disabled");
  });
  it("saves a populated title for both new and existing themes", () => {
    expect(themeSubmitAction("Reflection", true)).toBe("save");
    expect(themeSubmitAction("Reflection", false)).toBe("save");
  });
});