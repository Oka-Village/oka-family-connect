import { describe, expect, it } from "vitest";
import { mergeOther, toggleValue } from "./arrival";

describe("arrival helpers", () => {
  it("toggles values in a multi-select list", () => {
    expect(toggleValue(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleValue(["a", "b"], "a")).toEqual(["b"]);
  });

  it("appends a trimmed other value once", () => {
    expect(mergeOther(["a"], "  b  ")).toEqual(["a", "b"]);
    expect(mergeOther(["a", "b"], "b")).toEqual(["a", "b"]);
    expect(mergeOther(["a"], "   ")).toEqual(["a"]);
  });
});
