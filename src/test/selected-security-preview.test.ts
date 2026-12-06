import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

describe("event preview cover serving", () => {
  const STORAGE = "https://test.supabase.co";
  let previousStorageUrl: string | undefined;

  beforeEach(() => {
    previousStorageUrl = process.env["SUPABASE_URL"];
    process.env["SUPABASE_URL"] = STORAGE;
    mocks.row.mockResolvedValue({ data: { photo_url: "events/cover.jpg" } });
    mocks.rpc.mockResolvedValue({ data: ["events/cover.jpg"], error: null });
    mocks.signed.mockResolvedValue({
      data: { signedUrl: `${STORAGE}/storage/v1/object/sign/avatars/events/cover.jpg?token=abc` },
    });
  });

  afterEach(() => {
    if (previousStorageUrl === undefined) delete process.env["SUPABASE_URL"];
    else process.env["SUPABASE_URL"] = previousStorageUrl;
  });

  const okImage = () =>
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "image/jpeg" } }),
    );

  it("serves the real cover photo instead of the generic banner", async () => {
    const fetchSpy = okImage();
    const response = await invoke();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(await response.arrayBuffer()).toEqual(new Uint8Array([1, 2, 3]).buffer);
    fetchSpy.mockRestore();
  });

  it("only passes a fetch redirect mode the server runtime accepts", async () => {
    const fetchSpy = okImage();
    await invoke();
    expect(fetchSpy).toHaveBeenCalled();
    const init = fetchSpy.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(["follow", "manual"]).toContain(init?.redirect);
    fetchSpy.mockRestore();
  });

  it("falls back to the banner when storage answers with a redirect", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 302, headers: { location: `${STORAGE}/elsewhere.jpg` } }),
    );
    const response = await invoke();
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://app.example/og/default-gathering.jpg");
    fetchSpy.mockRestore();
  });

  it("falls back to the banner when storage answers with something that is not an image", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("not an image", { status: 200, headers: { "content-type": "text/plain" } }),
    );
    const response = await invoke();
    expect(response.headers.get("location")).toBe("https://app.example/og/default-gathering.jpg");
    fetchSpy.mockRestore();
  });
});