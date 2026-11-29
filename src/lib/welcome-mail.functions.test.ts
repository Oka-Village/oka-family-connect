import { describe, expect, it } from "vitest";

import { assertWelcomeEmailAdmin } from "./welcome-mail.functions";

describe("welcome email admin control", () => {
  it("allows a server-verified admin to send a test", async () => {
    const rpc = async () => ({ data: true, error: null });
    await expect(assertWelcomeEmailAdmin({ rpc }, "admin-id")).resolves.toBeUndefined();
  });

  it("rejects moderators and ordinary members before sending", async () => {
    const rpc = async () => ({ data: false, error: null });
    await expect(assertWelcomeEmailAdmin({ rpc }, "moderator-id")).rejects.toThrow("Only admins can send the welcome email test.");
  });
});
