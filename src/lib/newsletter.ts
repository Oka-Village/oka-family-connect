import { z } from "zod";

import { toCsv } from "@/lib/csv";

export const NEWSLETTER_CONSENT_VERSION = "substack-v1";
export const NEWSLETTER_PUBLICATION_URL = "https://okavillage.substack.com";
export const NEWSLETTER_OPT_IN_STORAGE_KEY = "oka-newsletter-opt-in";

export const NEWSLETTER_CONSENT_LABEL =
  "I would like to receive news and reflections from The Oka Journal on Substack";

export const NEWSLETTER_SOURCES = ["oneworldfamily", "okavillage", "other"] as const;
export type NewsletterSource = (typeof NEWSLETTER_SOURCES)[number];

const emailSchema = z.string().trim().email().max(320);

export const newsletterSubscribeInputSchema = z.object({
  email: emailSchema,
  source: z.enum(NEWSLETTER_SOURCES),
  optedIn: z.boolean(),
  memberId: z.string().uuid().optional().nullable(),
  consentVersion: z.string().trim().min(1).max(40).optional(),
});

export type NewsletterSubscribeInput = z.infer<typeof newsletterSubscribeInputSchema>;

export type NewsletterSubscriberRow = {
  email: string;
  source: NewsletterSource;
  member_id: string | null;
  opted_in: boolean;
  opted_in_at: string | null;
  opted_out_at: string | null;
  consent_version: string;
  exported_at: string | null;
  created_at?: string;
};

/** Normalize email for unique storage (trim + lowercase). */
export function normalizeNewsletterEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Browser: default checked when unset. */
export function readNewsletterOptInPreference(): boolean {
  if (typeof sessionStorage === "undefined") return true;
  try {
    const raw = sessionStorage.getItem(NEWSLETTER_OPT_IN_STORAGE_KEY);
    if (raw === null) return true;
    return raw === "true";
  } catch {
    return true;
  }
}

export function writeNewsletterOptInPreference(optedIn: boolean): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(NEWSLETTER_OPT_IN_STORAGE_KEY, optedIn ? "true" : "false");
  } catch {
    /* ignore quota / private mode */
  }
}

/** Ensure a preference exists before OAuth redirect (defaults to opted in). */
export function stashNewsletterOptInForSignup(optedIn = readNewsletterOptInPreference()): void {
  writeNewsletterOptInPreference(optedIn);
}

export function clearNewsletterOptInPreference(): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(NEWSLETTER_OPT_IN_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Pure merge for upsert: one row per email across sites.
 * Keep earliest created_at; attach member_id when known; re-subscribe after opt-out allowed.
 */
export function mergeNewsletterSubscriber(
  existing: NewsletterSubscriberRow | null,
  input: {
    email: string;
    source: NewsletterSource;
    optedIn: boolean;
    memberId?: string | null;
    consentVersion?: string;
    nowIso?: string;
  },
): NewsletterSubscriberRow {
  const email = normalizeNewsletterEmail(input.email);
  const now = input.nowIso ?? new Date().toISOString();
  const consent_version = input.consentVersion ?? NEWSLETTER_CONSENT_VERSION;
  const member_id = input.memberId ?? existing?.member_id ?? null;

  if (!existing) {
    return {
      email,
      source: input.source,
      member_id,
      opted_in: input.optedIn,
      opted_in_at: input.optedIn ? now : null,
      opted_out_at: input.optedIn ? null : now,
      consent_version,
      exported_at: null,
      created_at: now,
    };
  }

  let source = existing.source;
  if (existing.source === "other" && input.source !== "other") source = input.source;

  if (input.optedIn) {
    return {
      ...existing,
      email,
      source,
      member_id: member_id ?? existing.member_id,
      opted_in: true,
      opted_in_at: existing.opted_in && existing.opted_in_at ? existing.opted_in_at : now,
      opted_out_at: null,
      consent_version,
      // Re-opt-in after export should be re-exportable.
      exported_at: existing.opted_in ? existing.exported_at : null,
    };
  }

  return {
    ...existing,
    email,
    source,
    member_id: member_id ?? existing.member_id,
    opted_in: false,
    opted_out_at: now,
    consent_version,
  };
}

export type NewsletterCsvRow = {
  email: string;
  name: string | null;
  source: string;
  opted_in_at: string | null;
  member_id: string | null;
};

/** Substack-friendly CSV: email first, then audit columns. */
export function buildNewsletterCsvRows(rows: NewsletterCsvRow[]): (string | null)[][] {
  return [
    ["email", "name", "source", "opted_in_at", "member_id"],
    ...rows.map((r) => [r.email, r.name, r.source, r.opted_in_at, r.member_id]),
  ];
}

export function newsletterRowsToCsv(rows: NewsletterCsvRow[]): string {
  return toCsv(buildNewsletterCsvRows(rows));
}
