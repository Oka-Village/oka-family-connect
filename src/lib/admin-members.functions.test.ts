import { describe, expect, it } from "vitest";
import {
  ADMIN_MEMBER_CSV_HEADERS,
  assertStaffReader,
  authContactPhone,
  buildAdminMemberCsvRows,
  filterAdminMembers,
} from "./admin-members.functions";

const none = { pod_member: false, lifetime_member: false, vetted_facilitator: false, practice_count: 0 };
const rows = [
  { id: "1", display_name: "Zoe", email: "zoe@x.com", created_at: "2026-11-01T00:00:00.000Z", badges: { ...none, practice_count: 30 } },
  { id: "2", display_name: null, email: "shabana@y.com", created_at: "2026-12-01T00:00:00.000Z", badges: none },
  { id: "3", display_name: "Anna", email: "anna@x.com", created_at: "2026-10-01T00:00:00.000Z", badges: { ...none, vetted_facilitator: true } },
  { id: "4", display_name: "Ben", email: "ben@x.com", created_at: "2026-12-05T00:00:00.000Z", badges: { ...none, pod_member: true } },
];

describe("filterAdminMembers", () => {
  it("finds members by email even without a name", () => {
    expect(filterAdminMembers(rows, "SHABANA", 0, 25).page.map((r) => r.id)).toEqual(["2"]);
  });
  it("sorts badge-first then newest within a crest tier", () => {
    expect(filterAdminMembers(rows, "", 0, 25).page.map((r) => r.id)).toEqual(["3", "4", "1", "2"]);
  });
  it("filters by badge chip using earned-badge rules", () => {
    expect(filterAdminMembers(rows, "", 0, 25, "pod_member").page.map((r) => r.id)).toEqual(["4"]);
    expect(filterAdminMembers(rows, "", 0, 25, "practice_30").page.map((r) => r.id)).toEqual(["1"]);
  });
  it("pages beyond the first batch", () => {
    const r = filterAdminMembers(rows, "", 2, 2);
    expect(r.page.map((x) => x.id)).toEqual(["1", "2"]);
    expect(r.total).toBe(4);
  });
});

describe("staff member insights", () => {
  it("allows a server-verified staff member to read member insights", async () => {
    const rpc = async () => ({ data: true, error: null });
    await expect(assertStaffReader({ rpc }, "staff-id", "export members")).resolves.toBeUndefined();
  });

  it("rejects a non-staff caller before reading private member data", async () => {
    const rpc = async () => ({ data: false, error: null });
    await expect(assertStaffReader({ rpc }, "member-id", "export members")).rejects.toThrow(
      "Only admins and moderators can export members.",
    );
  });
});

describe("member CSV export", () => {
  it("includes every requested field", () => {
    expect(ADMIN_MEMBER_CSV_HEADERS).toEqual([
      "Name", "Email", "Phone", "Location", "Joined Date", "Trial Expiry", "Payment Status", "Paid Date", "Pod Status",
    ]);
  });

  it("exports signup, launch-aware trial expiry, verified paid date and every paid pod without extra member rows", () => {
    const result = buildAdminMemberCsvRows([{
      id: "member-1",
      name: "Guy",
      email: "guy@example.com",
      phone: "+8801000000000",
      location: "Dhaka",
      joinedAt: "2026-11-01T09:00:00.000Z",
      trialStartedAt: "2026-11-20T09:00:00.000Z",
      trialEndsAt: null,
      membership: { active: true, kind: "founding", current_period_end: null },
      paidAt: "2026-11-10T12:30:00.000Z",
      paidPodTitles: ["Fire Circle", "Story Pod"],
    }], new Date("2026-11-29T00:00:00.000Z"));

    expect(result).toHaveLength(2);
    expect(result[1]).toEqual([
      "Guy", "guy@example.com", "+8801000000000", "Dhaka", "2026-11-01", "2026-12-08", "Paid", "2026-11-10",
      "Enrolled: Fire Circle | Enrolled: Story Pod",
    ]);
  });

  it("leaves unknown trial and payment dates blank and reports no paid pod as None", () => {
    const result = buildAdminMemberCsvRows([{
      id: "member-2",
      name: null,
      email: "new@example.com",
      phone: null,
      location: null,
      joinedAt: "2026-11-29T09:00:00.000Z",
      trialStartedAt: null,
      trialEndsAt: null,
      membership: null,
      paidAt: null,
      paidPodTitles: [],
    }]);

    expect(result[1]).toEqual(["", "new@example.com", "", "", "2026-11-29", "", "Free", "", "None"]);
  });

  it("uses an existing auth phone or WhatsApp detail without inventing one", () => {
    expect(authContactPhone({ phone: "+15550000000", user_metadata: { phone: "+16660000000" } })).toBe("+15550000000");
    expect(authContactPhone({ user_metadata: { whatsapp: "+17770000000" } })).toBe("+17770000000");
    expect(authContactPhone({ user_metadata: {} })).toBe("");
  });
});
