import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ row: vi.fn(), rpc: vi.fn(), signed: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (config: unknown) => config }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => {
      const query = { select: () => query, eq: () => query, maybeSingle: mocks.row };
      return query;
    },
    rpc: mocks.rpc,
    storage: { from: () => ({ createSignedUrl: mocks.signed }) },
  },
}));
import { Route } from "@/routes/og/event/$slug";
const handler = (Route as unknown as { server: { handlers: { GET: (input: unknown) => Promise<Response> } } }).server.handlers.GET;
const invoke = () => handler({ params: { slug: "published-event" }, request: new Request("https://app.example/og/event/published-event") });
beforeEach(() => { vi.clearAllMocks(); });

describe("event preview outbound requests", () => {
  it("never fetches an external cover URL on the server", async () => {
    mocks.row.mockResolvedValue({ data: { photo_url: "https://127.0.0.1/private" } });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const response = await invoke();
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://127.0.0.1/private");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mocks.signed).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
  it("does not sign or fetch a cover lacking upload provenance", async () => {
    mocks.row.mockResolvedValue({ data: { photo_url: "victim/events/private.jpg" } });
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const response = await invoke();
    expect(response.headers.get("location")).toBe("https://app.example/og/default-gathering.jpg");
    expect(mocks.signed).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
  it("rejects an unsafe external URL instead of treating it as storage", async () => {
    mocks.row.mockResolvedValue({ data: { photo_url: "http://localhost/private" } });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect((await invoke()).headers.get("location")).toBe("https://app.example/og/default-gathering.jpg");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});