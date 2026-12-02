import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { getAdminEventReviews } from "@/lib/admin-event-reviews.functions";

const rpc = vi.fn();
const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn() };
const from = vi.fn(() => query);
const handler = getAdminEventReviews as unknown as (input: unknown) => Promise<unknown>;
const input = { data: { eventId: "event-one", page: 0 }, context: { userId: "caller", supabase: { rpc, from } } };

beforeEach(() => {
  vi.clearAllMocks();
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
});

describe("admin event review access", () => {
  it.each(["member", "host", "moderator"])("rejects a non-admin %s before reading reviews", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(handler(input)).rejects.toThrow("Forbidden");
    expect(rpc).toHaveBeenCalledWith("has_role", { _user_id: "caller", _role: "admin" });
    expect(from).not.toHaveBeenCalled();
  });
  it("fails closed when role verification fails", async () => {
    rpc.mockResolvedValue({ data: true, error: { message: "offline" } });
    await expect(handler(input)).rejects.toThrow("Forbidden");
    expect(from).not.toHaveBeenCalled();
  });
  it("lets admins read another member's review for only the selected event", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    query.range.mockResolvedValue({ data: [{ id: "review-one", self_attended: true, completed: true, rating: 5, comment: "Thank you", created_at: "2026-12-02T04:00:00Z", profile: { display_name: "Other Member" } }], count: 1, error: null });
    await expect(handler(input)).resolves.toMatchObject({ rows: [{ memberName: "Other Member", rating: 5, comment: "Thank you" }], total: 1 });
    expect(from).toHaveBeenCalledWith("event_reviews");
    expect(query.eq).toHaveBeenCalledWith("event_id", "event-one");
  });
  it("paginates so reviews beyond the first page remain reachable", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    query.range.mockResolvedValue({ data: [], count: 45, error: null });
    await expect(handler({ ...input, data: { eventId: "event-one", page: 2 } })).resolves.toMatchObject({ total: 45, pageSize: 20 });
    expect(query.range).toHaveBeenCalledWith(40, 59);
  });
});