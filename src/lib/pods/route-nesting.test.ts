import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const routeTree = readFileSync(fileURLToPath(new URL("../../routeTree.gen.ts", import.meta.url)), "utf8");

function updateBlock(routeImport: string) {
  const match = new RegExp(`${routeImport}\\.update\\(\\{[\\s\\S]*?\\n\\s*\\}`).exec(routeTree);
  expect(match, `${routeImport} missing from the generated route tree`).not.toBeNull();
  return match![0];
}

describe("pod join route nesting", () => {
  it("attaches the join route to the app layout, not inside the pod detail route", () => {
    // The pod detail page renders no <Outlet/>, so a child route under it never renders.
    const block = updateBlock("AuthenticatedPodsPodIdJoinRouteImport");
    expect(block).toMatch(/getParentRoute:\s*\(\)\s*=>\s*AuthenticatedRouteRoute/);
    expect(block).not.toContain("AuthenticatedPodsPodIdRoute");
  });

  it("keeps the join route reachable at /pods/$podId/join", () => {
    const block = updateBlock("AuthenticatedPodsPodIdJoinRouteImport");
    expect(block).toMatch(/path:\s*['"]\/pods\/\$podId\/join['"]/);
  });
});
