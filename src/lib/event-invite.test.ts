import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { saveReturnTo } from "./join-link";

const rpc = vi.fn();
function chain(result: { data: unknown; error: unknown } = { data: null, error: null }) {
  const query: {
    select: () => typeof query;
    eq: () => typeof query;
    maybeSingle: () => Promise<{ data: unknown; error: unknown }>;
  } = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => result,
  };
  return query;
}
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
    from: () => chain(),
  },
}));

import {
  hasPendingEventReturn,
  isMissingInviteFunction,
  pickInviteCard,
  resolveEventReturnDestination,
  saveEventJoinSlug,
  type InviteCardEvent,
} from "./event-invite";

function installMemoryStorage() {
  const store = new Map<string, string>();
  const memory = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => { store.clear(); },
  };
  Object.defineProperty(globalThis, "localStorage", { value: memory, configurable: true });
}

beforeAll(() => {
  installMemoryStorage();
});

afterEach(() => {
  localStorage.clear();
  rpc.mockReset();
});

const gathering = (overrides: Partial<InviteCardEvent> = {}): InviteCardEvent => ({
  id: "event-1",
  title: "Inauguration",
  starts_at: "2026-12-01T18:00:00.000Z",
  ends_at: "2026-12-01T19:00:00.000Z",
  timezone: "UTC",
  status: "published",
  ...overrides,
});

describe("hasPendingEventReturn", () => {
  it("is true when return-to points at an event or a join slug is stored", () => {
    expect(hasPendingEventReturn()).toBe(false);
    saveReturnTo("/events/evt-1?via=link");
    expect(hasPendingEventReturn()).toBe(true);
    localStorage.clear();
    saveEventJoinSlug("gathering-slug");
    expect(hasPendingEventReturn()).toBe(true);
  });
  it("ignores non-event return paths without a join slug", () => {
    saveReturnTo("/membership");
    expect(hasPendingEventReturn()).toBe(false);
  });
});

describe("resolveEventReturnDestination", () => {
  it("prefers the saved return-to path over the join slug", async () => {
    saveReturnTo("/events/preferred?via=link");
    saveEventJoinSlug("gathering-slug");
    await expect(resolveEventReturnDestination("user-1")).resolves.toBe("/events/preferred?via=link");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("falls back to claiming the stored join slug", async () => {
    saveEventJoinSlug("gathering-slug");
    rpc.mockResolvedValue({ data: "evt-claimed", error: null });
    await expect(resolveEventReturnDestination("user-1")).resolves.toBe("/events/evt-claimed?via=link");
    expect(rpc).toHaveBeenCalledWith("remember_event_invite", { _slug: "gathering-slug" });
  });
  it("returns null when nothing is pending", async () => {
    await expect(resolveEventReturnDestination("user-1")).resolves.toBeNull();
  });
});

describe("isMissingInviteFunction", () => {
  it("recognizes a database that has not installed the invite function", () => {
    expect(isMissingInviteFunction({ code: "PGRST202", message: "Could not find the function public.remember_event_invite" })).toBe(true);
    expect(isMissingInviteFunction({ code: "42883", message: "function public.remember_event_invite(text) does not exist" })).toBe(true);
    expect(isMissingInviteFunction({ message: "Could not find the function remember_event_invite in the schema cache" })).toBe(true);
  });
  it("leaves real failures on the invite path", () => {
    expect(isMissingInviteFunction({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isMissingInviteFunction(null)).toBe(false);
    expect(isMissingInviteFunction({ message: "Not signed in" })).toBe(false);
  });
});

describe("pickInviteCard", () => {
  const now = Date.parse("2026-11-06T00:00:00.000Z");

  it("picks the latest published gathering that has not ended", () => {
    const older = gathering({ id: "older", title: "Older" });
    const newer = gathering({ id: "newer", title: "Newer" });
    expect(pickInviteCard(
      [
        { event_id: "older", created_at: "2026-11-01T00:00:00.000Z" },
        { event_id: "newer", created_at: "2026-11-05T00:00:00.000Z" },
      ],
      [older, newer],
      now,
    )?.id).toBe("newer");
  });
  it("skips a past, cancelled, or missing event and keeps a later upcoming one", () => {
    const past = gathering({ id: "past", ends_at: "2026-11-01T00:00:00.000Z" });
    const cancelled = gathering({ id: "cancelled", status: "cancelled" });
    const upcoming = gathering({ id: "upcoming", title: "Still ahead" });
    expect(pickInviteCard(
      [
        { event_id: "upcoming", created_at: "2026-11-02T00:00:00.000Z" },
        { event_id: "missing", created_at: "2026-11-04T00:00:00.000Z" },
        { event_id: "cancelled", created_at: "2026-11-05T00:00:00.000Z" },
        { event_id: "past", created_at: "2026-11-06T00:00:00.000Z" },
      ],
      [past, cancelled, upcoming],
      now,
    )?.title).toBe("Still ahead");
  });
  it("returns nothing when every visit is over", () => {
    expect(pickInviteCard(
      [{ event_id: "past", created_at: "2026-11-01T00:00:00.000Z" }],
      [gathering({ id: "past", ends_at: "2026-10-01T00:00:00.000Z" })],
      now,
    )).toBeNull();
  });
});
