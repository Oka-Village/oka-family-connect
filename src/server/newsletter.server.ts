import type { SupabaseClient } from "@supabase/supabase-js";

import {
  mergeNewsletterSubscriber,
  NEWSLETTER_CONSENT_VERSION,
  normalizeNewsletterEmail,
  type NewsletterSource,
  type NewsletterSubscriberRow,
} from "@/lib/newsletter";
import type { Database } from "@/integrations/supabase/types";

type Admin = SupabaseClient<Database>;

/** Upsert one newsletter row by normalized email (shared across sites). */
export async function upsertNewsletterSubscriber(
  admin: Admin,
  input: {
    email: string;
    source: NewsletterSource;
    optedIn: boolean;
    memberId?: string | null;
    consentVersion?: string;
  },
): Promise<{ ok: true }> {
  const email = normalizeNewsletterEmail(input.email);
  const found = await admin
    .from("newsletter_subscribers")
    .select("email,source,member_id,opted_in,opted_in_at,opted_out_at,consent_version,exported_at,created_at")
    .eq("email", email)
    .maybeSingle();
  if (found.error) throw new Error("We couldn't save that newsletter preference. Please try again.");

  const existing = found.data
    ? ({
        ...found.data,
        source: found.data.source as NewsletterSource,
      } satisfies NewsletterSubscriberRow)
    : null;

  const merged = mergeNewsletterSubscriber(existing, {
    email,
    source: input.source,
    optedIn: input.optedIn,
    ...(input.memberId === undefined ? {} : { memberId: input.memberId }),
    consentVersion: input.consentVersion ?? NEWSLETTER_CONSENT_VERSION,
  });

  const payload = {
    email: merged.email,
    source: merged.source,
    member_id: merged.member_id,
    opted_in: merged.opted_in,
    opted_in_at: merged.opted_in_at,
    opted_out_at: merged.opted_out_at,
    consent_version: merged.consent_version,
    exported_at: merged.exported_at,
  };

  if (!existing) {
    const { error } = await admin.from("newsletter_subscribers").insert({
      ...payload,
      ...(merged.created_at === undefined ? {} : { created_at: merged.created_at }),
    });
    if (error) throw new Error("We couldn't save that newsletter preference. Please try again.");
  } else {
    const { error } = await admin.from("newsletter_subscribers").update(payload).eq("email", email);
    if (error) throw new Error("We couldn't save that newsletter preference. Please try again.");
  }
  return { ok: true };
}
