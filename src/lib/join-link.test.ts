import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  canShareEventLink,
  isEventReturnPath,
  joinPath,
  joinUrl,
  peekReturnTo,
  saveReturnTo,
  takeReturnTo,
} from "./join-link";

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
});

describe("joinUrl", () => {
  it("always uses the production origin for tagged event links", () => {
    expect(joinUrl("abc123", "DAN50")).toBe("https://www.oneworldfamily.app/join/abc123?ref=DAN50");
  });
  it("uses the production origin without adding a ref for plain event links", () => {
    expect(joinUrl("abc123", null)).toBe("https://www.oneworldfamily.app/join/abc123");
  });
  it("routes an event invitation to its preview-enabled slug with the sharer's referral", () => {
    expect(joinUrl("stories-that-help-us-grow-inspiration-connection-52b9ec", "7D31AD8C")).toBe(
      "https://www.oneworldfamily.app/join/stories-that-help-us-grow-inspiration-connection-52b9ec?ref=7D31AD8C",
    );
  });
});

describe("joinPath", () => {
  it("adds the sharer's affiliate code as ?ref=", () => {
    expect(joinPath("abc123", "DAN50")).toBe("/join/abc123?ref=DAN50");
  });
  it("keeps the plain link when the sharer has no affiliate code", () => {
    expect(joinPath("abc123", null)).toBe("/join/abc123");
    expect(joinPath("abc123", "  ")).toBe("/join/abc123");
  });
});

describe("canShareEventLink", () => {
  it("allows every signed-in member to share a published event without a prior code", () => {
    expect(canShareEventLink(true, "published")).toBe(true);
  });
  it("does not allow signed-out visitors to generate attributed links", () => {
    expect(canShareEventLink(false, "published")).toBe(false);
  });
  it("does not share unpublished events", () => {
    for (const status of ["pending_approval", "rejected", "cancelled"]) {
      expect(canShareEventLink(true, status)).toBe(false);
    }
  });
  it("keeps the event constant while changing the referral to the member sharing", () => {
    expect(joinUrl("micheline-session", "AMIT1234")).toBe("https://www.oneworldfamily.app/join/micheline-session?ref=AMIT1234");
    expect(joinUrl("micheline-session", "MICHELINE")).toBe("https://www.oneworldfamily.app/join/micheline-session?ref=MICHELINE");
  });
});

describe("isEventReturnPath", () => {
  it("recognizes event detail and join paths", () => {
    expect(isEventReturnPath("/events/abc?via=link")).toBe(true);
    expect(isEventReturnPath("/join/my-slug")).toBe(true);
  });
  it("rejects unrelated paths", () => {
    expect(isEventReturnPath("/home")).toBe(false);
    expect(isEventReturnPath("/membership")).toBe(false);
    expect(isEventReturnPath("/events")).toBe(false);
  });
});

describe("return-to memory", () => {
  it("lets peek read without clearing, then take consumes", () => {
    saveReturnTo("/events/evt-1?via=link");
    expect(peekReturnTo()).toBe("/events/evt-1?via=link");
    expect(peekReturnTo()).toBe("/events/evt-1?via=link");
    expect(takeReturnTo()).toBe("/events/evt-1?via=link");
    expect(peekReturnTo()).toBeNull();
    expect(takeReturnTo()).toBeNull();
  });
  it("rejects expired or unsafe paths", () => {
    localStorage.setItem("oka:return-to", JSON.stringify({ path: "/events/old", at: Date.now() - 31 * 60_000 }));
    expect(peekReturnTo()).toBeNull();
    saveReturnTo("//evil.example");
    expect(peekReturnTo()).toBeNull();
  });
});
