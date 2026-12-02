import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  welcome: vi.fn(),
  insert: vi.fn(),
  from: vi.fn(),
  getUserById: vi.fn(),
}));

vi.mock("@/server/email.server", () => ({ sendResendEmail: mocks.send }));
vi.mock("@/server/welcome-mail.server", () => ({ sendWelcomeEmailToMember: mocks.welcome }));
vi.mock("@/server/slack.server", () => ({ sendSlackEventAlert: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mocks.from, auth: { admin: { getUserById: mocks.getUserById } } },
}));

import { announceSignup, emailStaff } from "./community-alerts.server";
import { paymentAdminNotice } from "@/lib/community-notifications";

const staff = ["daniel-gmail", "daniel-zoe", "liran", "other-staff"];
const emails: Record<string, string> = {
  "daniel-gmail": "DANIELevIATHAN@GMAIL.COM",
  "daniel-zoe": "Daniel@Zoe.Garden",
  liran: "liran@okavillage.com",
  "other-staff": "other@example.com",
  member: "member@example.com",
  referrer: "referrer@example.com",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", undefined);
  mocks.getUserById.mockImplementation(async (id: string) => ({ data: { user: { email: emails[id] } }, error: null }));
  mocks.insert.mockResolvedValue({ error: null });
  mocks.from.mockImplementation((table: string) => {
    const result = table === "user_roles"
      ? { data: staff.map((user_id) => ({ user_id })) }
      : table === "profiles"
        ? { data: { display_name: "New Member", created_at: new Date().toISOString(), onboarded_at: new Date().toISOString() } }
        : table === "affiliate_referrals"
          ? { data: { affiliates: { user_id: "referrer" } } }
          : { count: 0 };
    const query = {
      select: vi.fn((): object => query),
      eq: vi.fn((): object => query),
      in: vi.fn(async () => result),
      maybeSingle: vi.fn(async () => result),
      insert: mocks.insert,
      then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
    };
    return query;
  });
});

afterEach(() => vi.unstubAllEnvs());

describe("signup-only staff email exclusions", () => {
  it.each([
    { display_name: null, onboarded_at: new Date().toISOString() },
    { display_name: "Unfinished Member", onboarded_at: null },
  ])("does not announce an incomplete signup: %o", async (profile) => {
    mocks.from.mockImplementation((table: string) => {
      if (table !== "profiles") throw new Error(`Unexpected table: ${table}`);
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { ...profile, created_at: new Date().toISOString() } }),
          }),
        }),
      };
    });

    await announceSignup("member");

    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.welcome).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it.each(["danieleviathan@gmail.com", "daniel@zoe.garden"])("excludes %s case-insensitively only from the signup admin notice", async (excluded) => {
    await announceSignup("member");
    const adminSends = mocks.send.mock.calls.filter(([input]) => input.notice.subject.startsWith("New member registered"));
    expect(adminSends).toHaveLength(2);
    expect(adminSends.map(([input]) => input.to.toLowerCase())).not.toContain(excluded);
    expect(adminSends.map(([input]) => input.to)).toEqual(["liran@okavillage.com", "other@example.com"]);
    for (const user_id of staff) {
      expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id, type: "new_member" }));
    }
    expect(mocks.welcome).toHaveBeenCalledWith(expect.objectContaining({ userId: "member", email: "member@example.com" }));
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ to: "referrer@example.com" }));
  });

  it("keeps all staff recipients for a payment notice without an exclude list", async () => {
    await emailStaff(paymentAdminNotice({ memberName: "Member", memberEmail: "member@example.com", purpose: "founding_lifetime", paymentType: "Subscription Payment", amountCents: 25000, currency: "usd", reference: "test-session", referrer: null, status: "paid", paidAt: "2026-03-01T12:00:00.000Z" }, "https://www.oneworldfamily.app/admin?tab=paid-members"));
    expect(mocks.send.mock.calls.map(([input]) => input.to)).toEqual(staff.map((id) => emails[id]));
  });

  it("applies exclusions after resolving the fallback address", async () => {
    mocks.from.mockReturnValue({ select: () => ({ in: async () => ({ data: [] }) }) });
    vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "Daniel@Zoe.Garden");
    const notice = paymentAdminNotice({ memberName: "Member", memberEmail: null, purpose: "founding_lifetime", paymentType: "Subscription Payment", amountCents: 25000, currency: "usd", reference: "test-session", referrer: null, status: "paid", paidAt: "2026-03-01T12:00:00.000Z" }, "https://www.oneworldfamily.app/admin?tab=paid-members");
    await emailStaff(notice, ["daniel@zoe.garden"]);
    expect(mocks.send).not.toHaveBeenCalled();
    await emailStaff(notice);
    expect(mocks.send).toHaveBeenCalledWith({ to: "Daniel@Zoe.Garden", notice });
  });
});