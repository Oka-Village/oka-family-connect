import { describe, expect, it } from "vitest";
import { matchesQuery } from "./search-match";

describe("matchesQuery", () => {
  it("empty query matches everything", () => expect(matchesQuery("  ", ["x"])).toBe(true));
  it("ignores case and accents", () => expect(matchesQuery("cafe", ["Café Talk"])).toBe(true));
  it("requires every word across fields", () => {
    expect(matchesQuery("rewire micheline", ["Rewire Your Brain", "Micheline Green"])).toBe(true);
    expect(matchesQuery("rewire yoga", ["Rewire Your Brain", "Micheline Green"])).toBe(false);
  });
});
