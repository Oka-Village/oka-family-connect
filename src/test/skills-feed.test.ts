import { describe, expect, it } from "vitest";
import { onePerOwner } from "@/lib/skills-feed";

describe("onePerOwner", () => {
  it("shows one skill per member and counts the others", () => {
    const out = onePerOwner([{ id: "a", owner_id: "x" }, { id: "b", owner_id: "y" }, { id: "c", owner_id: "x" }, { id: "d", owner_id: "x" }]);
    expect(out.map((s) => [s.id, s.moreCount])).toEqual([["a", 2], ["b", 0]]);
  });
  it("keeps the member's other skills so they can be opened", () => {
    const out = onePerOwner([{ id: "a", owner_id: "x" }, { id: "b", owner_id: "y" }, { id: "c", owner_id: "x" }]);
    expect(out[0]?.others.map((s) => s.id)).toEqual(["c"]);
    expect(out[1]?.others).toEqual([]);
  });
});
