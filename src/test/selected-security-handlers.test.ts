import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));

import { notifyEventStatus, saveEventDetails } from "@/lib/event-notifications.functions";
import { adminDeleteMember } from "@/lib/admin-members.functions";
import { assertActiveCaller } from "@/lib/active-caller";
import { publicImageSigner } from "@/server/public-images.server";
import { externalImageUrl, isStoredDisplayImage } from "@/lib/public-image-url";

const rpc = vi.fn();
const from = vi.fn();
const signUrls = vi.fn();
const client = { rpc, from, storage: { from: () => ({ createSignedUrls: signUrls }) } } as unknown as SupabaseClient<Database>;
const own = "11111111-1111-1111-1111-111111111111/events/cover.jpg";
const victim = "22222222-2222-2222-2222-222222222222/private.jpg";

beforeEach(() => { vi.clearAllMocks(); });

describe("selected suspended-caller handlers", () => {
  it.each([
    ["publication changes", notifyEventStatus],
    ["event edits", saveEventDetails],
    ["account deletion", adminDeleteMember],
  ])("blocks %s before reading or changing records", async (_label, fn) => {
    rpc.mockResolvedValue({ data: false, error: null });
    const handler = fn as unknown as (input: unknown) => Promise<unknown>;
    await expect(handler({ data: { userId: "other-member" }, context: { userId: "suspended-admin", supabase: client } })).rejects.toThrow("Your account cannot make this change.");
    expect(rpc).toHaveBeenCalledWith("caller_is_not_suspended");
    expect(from).not.toHaveBeenCalled();
  });
  it("retains access for active callers", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    await expect(assertActiveCaller(client)).resolves.toBeUndefined();
  });
  it("fails closed when the suspension check fails", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "unavailable" } });
    await expect(assertActiveCaller(client)).rejects.toThrow();
  });
});

describe("public signing authorization", () => {
  it("signs approved uploaded covers but never arbitrary private paths", async () => {
    rpc.mockResolvedValue({ data: [own], error: null });
    signUrls.mockResolvedValue({ data: [{ path: own, signedUrl: "https://storage.example/approved" }] });
    const sign = await publicImageSigner(client, [own, victim]);
    expect(signUrls).toHaveBeenCalledWith([own], 300);
    expect(sign(own)).toBe("https://storage.example/approved");
    expect(sign(victim)).toBeNull();
  });
  it("does not sign when database authorization fails", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "unavailable" } });
    expect((await publicImageSigner(client, [victim]))(victim)).toBeNull();
    expect(signUrls).not.toHaveBeenCalled();
  });
  it("does not submit private originals for signing", async () => {
    const original = own.replace("cover.jpg", "originals/cover.jpg");
    expect((await publicImageSigner(client, [original]))(original)).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("returns external HTTPS images without signing or fetching them", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const url = "https://photos.example/cover.jpg";
    expect((await publicImageSigner(client, [url]))(url)).toBe(url);
    expect(rpc).not.toHaveBeenCalled();
    expect(signUrls).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
  it.each(["javascript:alert(1)", "http://localhost/private", "https://name:secret@example.com/a", "file:///private"])("rejects unsafe image addresses: %s", (path) => {
    expect(externalImageUrl(path)).toBeNull();
    expect(isStoredDisplayImage(path)).toBe(false);
  });
});