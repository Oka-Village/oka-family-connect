import { describe, expect, it } from "vitest";

import {
  buildNewsletterCsvRows,
  mergeNewsletterSubscriber,
  newsletterRowsToCsv,
  newsletterSubscribeInputSchema,
  normalizeNewsletterEmail,
  NEWSLETTER_CONSENT_VERSION,
} from "./newsletter";

describe("normalizeNewsletterEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeNewsletterEmail("  Ada@Example.COM ")).toBe("ada@example.com");
  });
});

describe("newsletterSubscribeInputSchema", () => {
  it("accepts a valid payload", () => {
    expect(
      newsletterSubscribeInputSchema.parse({
        email: "ada@example.com",
        source: "okavillage",
        optedIn: true,
      }),
    ).toMatchObject({ email: "ada@example.com", source: "okavillage", optedIn: true });
  });

  it("rejects invalid email and source", () => {
    expect(() =>
      newsletterSubscribeInputSchema.parse({ email: "nope", source: "okavillage", optedIn: true }),
    ).toThrow();
    expect(() =>
      newsletterSubscribeInputSchema.parse({
        email: "ada@example.com",
        source: "mailchimp",
        optedIn: true,
      }),
    ).toThrow();
  });
});

describe("mergeNewsletterSubscriber", () => {
  const now = "2026-12-08T12:00:00.000Z";

  it("creates an opted-in row", () => {
    expect(
      mergeNewsletterSubscriber(null, {
        email: "Ada@Example.com",
        source: "oneworldfamily",
        optedIn: true,
        memberId: "11111111-1111-1111-1111-111111111111",
        nowIso: now,
      }),
    ).toEqual({
      email: "ada@example.com",
      source: "oneworldfamily",
      member_id: "11111111-1111-1111-1111-111111111111",
      opted_in: true,
      opted_in_at: now,
      opted_out_at: null,
      consent_version: NEWSLETTER_CONSENT_VERSION,
      exported_at: null,
      created_at: now,
    });
  });

  it("dedupes by email and attaches member_id without duplicating", () => {
    const existing = mergeNewsletterSubscriber(null, {
      email: "ada@example.com",
      source: "okavillage",
      optedIn: true,
      nowIso: "2026-01-01T00:00:00.000Z",
    });
    const merged = mergeNewsletterSubscriber(existing, {
      email: "ADA@example.com",
      source: "oneworldfamily",
      optedIn: true,
      memberId: "11111111-1111-1111-1111-111111111111",
      nowIso: now,
    });
    expect(merged.email).toBe("ada@example.com");
    expect(merged.source).toBe("okavillage");
    expect(merged.member_id).toBe("11111111-1111-1111-1111-111111111111");
    expect(merged.opted_in_at).toBe("2026-01-01T00:00:00.000Z");
    expect(merged.created_at).toBe("2026-01-01T00:00:00.000Z");
  });

  it("records explicit opt-out and allows re-subscribe", () => {
    const existing = mergeNewsletterSubscriber(null, {
      email: "ada@example.com",
      source: "oneworldfamily",
      optedIn: true,
      nowIso: "2026-01-01T00:00:00.000Z",
    });
    const out = mergeNewsletterSubscriber(existing, {
      email: "ada@example.com",
      source: "oneworldfamily",
      optedIn: false,
      nowIso: now,
    });
    expect(out.opted_in).toBe(false);
    expect(out.opted_out_at).toBe(now);

    const again = mergeNewsletterSubscriber(
      { ...out, exported_at: "2026-06-01T00:00:00.000Z" },
      {
        email: "ada@example.com",
        source: "oneworldfamily",
        optedIn: true,
        nowIso: "2026-12-09T00:00:00.000Z",
      },
    );
    expect(again.opted_in).toBe(true);
    expect(again.opted_out_at).toBeNull();
    expect(again.exported_at).toBeNull();
    expect(again.opted_in_at).toBe("2026-12-09T00:00:00.000Z");
  });

  it("promotes source away from other", () => {
    const existing = mergeNewsletterSubscriber(null, {
      email: "ada@example.com",
      source: "other",
      optedIn: true,
      nowIso: now,
    });
    const merged = mergeNewsletterSubscriber(existing, {
      email: "ada@example.com",
      source: "okavillage",
      optedIn: true,
      nowIso: now,
    });
    expect(merged.source).toBe("okavillage");
  });
});

describe("newsletter CSV", () => {
  it("builds Substack-friendly rows and escapes formulas via toCsv", () => {
    const rows = buildNewsletterCsvRows([
      {
        email: "ada@example.com",
        name: "=SUM(1)",
        source: "oneworldfamily",
        opted_in_at: "2026-12-08T12:00:00.000Z",
        member_id: null,
      },
    ]);
    expect(rows[0]).toEqual(["email", "name", "source", "opted_in_at", "member_id"]);
    const csv = newsletterRowsToCsv([
      {
        email: "ada@example.com",
        name: "=SUM(1)",
        source: "oneworldfamily",
        opted_in_at: "2026-12-08T12:00:00.000Z",
        member_id: null,
      },
    ]);
    expect(csv).toContain('"\'=SUM(1)"');
    expect(csv.startsWith("\uFEFF")).toBe(true);
  });
});
