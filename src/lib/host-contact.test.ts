import { describe, expect, it } from "vitest";
import { normalizePhone, smsLink, whatsappLink } from "./host-contact";

describe("normalizePhone", () => {
  it("keeps country code digits from + format", () => expect(normalizePhone("+1 (415) 555-0123")).toBe("14155550123"));
  it("accepts 00 prefix", () => expect(normalizePhone("0044 20 7946 0958")).toBe("442079460958"));
  it("rejects numbers without country code", () => expect(normalizePhone("415 555 0123")).toBeNull());
  it("rejects too short or letters", () => {
    expect(normalizePhone("+12345")).toBeNull();
    expect(normalizePhone("+1 415 abc 0123")).toBeNull();
  });
});

describe("links", () => {
  it("builds wa.me and sms links with encoded text", () => {
    expect(whatsappLink("14155550123", "Hi A & B")).toBe("https://wa.me/14155550123?text=Hi%20A%20%26%20B");
    expect(smsLink("14155550123", "Hi")).toBe("sms:+14155550123?&body=Hi");
  });
});
