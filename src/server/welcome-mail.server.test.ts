import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  maybeSingle: vi.fn(),
  insert: vi.fn(),
  select: vi.fn(),
  remove: vi.fn(),
  deleteEq: vi.fn(),
  deleteTypeEq: vi.fn(),
}));

vi.mock("@/server/email.server", () => ({ sendResendMessage: mocks.send }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({ insert: mocks.insert, delete: mocks.remove }),
  },
}));

import { sendWelcomeEmailTest, sendWelcomeEmailToMember } from "./welcome-mail.server";
import { WELCOME_EMAIL_FROM, WELCOME_EMAIL_REPLY_TO } from "@/lib/welcome-email";

const input = { userId: "52b9ec09-6a9e-4172-a1c1-c66135373a0d", displayName: "Liran Rosenfeld", email: "member@example.com" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("WELCOME_EMAILS_ENABLED", "true");
  mocks.insert.mockReturnValue({ select: mocks.select });
  mocks.select.mockReturnValue({ maybeSingle: mocks.maybeSingle });
  mocks.maybeSingle.mockResolvedValue({ data: { id: input.userId }, error: null });
  mocks.send.mockResolvedValue({ ok: true, id: "email-id" });
  mocks.remove.mockReturnValue({ eq: mocks.deleteEq });
  mocks.deleteEq.mockReturnValue({ eq: mocks.deleteTypeEq });
  mocks.deleteTypeEq.mockResolvedValue({ error: null });
});

describe("welcome email delivery", () => {
  it("sends automatically after approval with no activation override", async () => {
    vi.stubEnv("WELCOME_EMAILS_ENABLED", undefined);
    await expect(sendWelcomeEmailToMember(input)).resolves.toMatchObject({ ok: true, id: "email-id" });
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ to: input.email }));
  });

  it("claims a member once and skips every later duplicate before provider send", async () => {
    mocks.maybeSingle
      .mockResolvedValueOnce({ data: { id: input.userId }, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: "23505", message: "duplicate" } });

    await expect(sendWelcomeEmailToMember(input)).resolves.toMatchObject({ ok: true, id: "email-id" });
    await expect(sendWelcomeEmailToMember(input)).resolves.toEqual({ ok: true, skipped: "already_sent" });

    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({
      to: input.email,
      from: WELCOME_EMAIL_FROM,
      replyTo: WELCOME_EMAIL_REPLY_TO,
      idempotencyKey: `welcome-member/${input.userId}`,
    }));
  });

  it("does not claim or send while automatic delivery is paused", async () => {
    vi.stubEnv("WELCOME_EMAILS_ENABLED", "false");
    await expect(sendWelcomeEmailToMember(input)).resolves.toEqual({ ok: true, skipped: "disabled" });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("releases an unconfigured claim so it can succeed after email setup", async () => {
    mocks.send.mockResolvedValue({ ok: false, reason: "not_configured" });
    await expect(sendWelcomeEmailToMember(input)).resolves.toMatchObject({ ok: false, reason: "not_configured" });
    expect(mocks.deleteEq).toHaveBeenCalledWith("id", input.userId);
    expect(mocks.deleteTypeEq).toHaveBeenCalledWith("type", "welcome_email_delivery");
  });

  it("sends an admin review without consuming the member's one-time claim", async () => {
    await expect(sendWelcomeEmailTest("liran@okavillage.com")).resolves.toMatchObject({ ok: true, id: "email-id" });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ to: "liran@okavillage.com", from: WELCOME_EMAIL_FROM, replyTo: WELCOME_EMAIL_REPLY_TO }));
  });
});
