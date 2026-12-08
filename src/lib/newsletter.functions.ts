import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertStaffReader } from "@/lib/admin-members.functions";
import {
  NEWSLETTER_CONSENT_VERSION,
  newsletterRowsToCsv,
  newsletterSubscribeInputSchema,
  normalizeNewsletterEmail,
} from "@/lib/newsletter";

/** Authenticated: record the caller's Substack/newsletter preference (OWF signup/onboarding). */
export const recordMyNewsletterOptIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) =>
    z.object({ optedIn: z.boolean() }).parse(value),
  )
  .handler(async ({ data, context }) => {
    const { data: userData, error: userError } = await context.supabase.auth.getUser();
    if (userError || !userData.user?.email) {
      throw new Error("We couldn't read your email for the newsletter. Please try again.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { upsertNewsletterSubscriber } = await import("@/server/newsletter.server");
    await upsertNewsletterSubscriber(supabaseAdmin, {
      email: userData.user.email,
      source: "oneworldfamily",
      optedIn: data.optedIn,
      memberId: context.userId,
      consentVersion: NEWSLETTER_CONSENT_VERSION,
    });
    return { ok: true as const };
  });

/** Staff: counts for admin newsletter panel. */
export const getNewsletterSubscriberCounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertStaffReader(context.supabase, context.userId, "view newsletter subscribers");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const optedIn = await supabaseAdmin
      .from("newsletter_subscribers")
      .select("id", { count: "exact", head: true })
      .eq("opted_in", true);
    if (optedIn.error) throw new Error("We couldn't read newsletter subscribers. Please try again.");

    const pending = await supabaseAdmin
      .from("newsletter_subscribers")
      .select("id", { count: "exact", head: true })
      .eq("opted_in", true)
      .is("exported_at", null);
    if (pending.error) throw new Error("We couldn't read newsletter subscribers. Please try again.");

    return {
      optedInTotal: optedIn.count ?? 0,
      notExported: pending.count ?? 0,
    };
  });

/** Staff: Substack CSV export; marks included rows as exported when onlyNotExported. */
export const exportNewsletterSubscribersCsv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) =>
    z.object({ onlyNotExported: z.boolean().optional() }).parse(value ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertStaffReader(context.supabase, context.userId, "export newsletter subscribers");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const onlyNotExported = data.onlyNotExported !== false;

    let query = supabaseAdmin
      .from("newsletter_subscribers")
      .select("email,source,opted_in_at,member_id,exported_at")
      .eq("opted_in", true)
      .order("opted_in_at", { ascending: true })
      .order("email", { ascending: true });
    if (onlyNotExported) query = query.is("exported_at", null);

    const { data: rows, error } = await query;
    if (error) throw new Error("We couldn't export newsletter subscribers. Please try again.");

    const memberIds = [...new Set((rows ?? []).map((r) => r.member_id).filter(Boolean))] as string[];
    const names = new Map<string, string | null>();
    if (memberIds.length) {
      const { data: profiles, error: pErr } = await supabaseAdmin
        .from("profiles")
        .select("id,display_name")
        .in("id", memberIds);
      if (pErr) throw new Error("We couldn't read member names for the export. Please try again.");
      for (const p of profiles ?? []) names.set(p.id, p.display_name);
    }

    const csvRows = (rows ?? []).map((r) => ({
      email: normalizeNewsletterEmail(r.email),
      name: r.member_id ? (names.get(r.member_id) ?? null) : null,
      source: r.source,
      opted_in_at: r.opted_in_at,
      member_id: r.member_id,
    }));

    const csv = newsletterRowsToCsv(csvRows);

    if (csvRows.length > 0) {
      const now = new Date().toISOString();
      const emails = csvRows.map((r) => r.email);
      // Mark in chunks to stay under URL/payload limits.
      for (let i = 0; i < emails.length; i += 200) {
        const chunk = emails.slice(i, i + 200);
        const { error: markErr } = await supabaseAdmin
          .from("newsletter_subscribers")
          .update({ exported_at: now })
          .in("email", chunk)
          .eq("opted_in", true);
        if (markErr) throw new Error("We exported the CSV but couldn't mark rows as exported. Please try again.");
      }
    }

    return { csv, count: csvRows.length };
  });

/** Validate public subscribe body (shared with HTTP route). */
export function parsePublicNewsletterSubscribeBody(body: unknown) {
  return newsletterSubscribeInputSchema.parse(body);
}
