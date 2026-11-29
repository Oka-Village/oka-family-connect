import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendResendMessage } from "@/server/email.server";
import {
  WELCOME_EMAIL_DELIVERY_TYPE,
  WELCOME_EMAIL_FROM,
  WELCOME_EMAIL_REPLY_TO,
  buildWelcomeEmail,
  welcomeEmailAutomationEnabled,
  welcomeEmailDeliveryMarker,
  welcomeEmailIdempotencyKey,
} from "@/lib/welcome-email";

function db() {
  return supabaseAdmin as unknown as SupabaseClient;
}

/**
 * Real signups use an atomic notification-row claim plus provider idempotency.
 * Tests deliberately bypass this claim so Liran can request another preview.
 */
export async function sendWelcomeEmailToMember(input: { userId: string; displayName: string | null; email: string | null }) {
  if (!welcomeEmailAutomationEnabled(process.env["WELCOME_EMAILS_ENABLED"])) {
    return { ok: true as const, skipped: "disabled" as const };
  }
  if (!input.email) return { ok: false as const, reason: "failed" as const, error: "The new member has no email address." };

  const marker = welcomeEmailDeliveryMarker(input.userId, new Date().toISOString());
  const claim = await db().from("notifications").insert(marker).select("id").maybeSingle();
  if (claim.error?.code === "23505") return { ok: true as const, skipped: "already_sent" as const };
  if (claim.error || !claim.data) {
    console.error("[welcome-email] Could not claim member delivery", claim.error?.message ?? "No claim returned");
    return { ok: false as const, reason: "failed" as const, error: "Could not record the welcome email delivery." };
  }

  const message = buildWelcomeEmail(input.displayName);
  const sent = await sendResendMessage({
    to: input.email,
    from: WELCOME_EMAIL_FROM,
    replyTo: WELCOME_EMAIL_REPLY_TO,
    subject: message.subject,
    text: message.text,
    html: message.html,
    idempotencyKey: welcomeEmailIdempotencyKey(input.userId),
  });
  if (!sent.ok) {
    // Configuration failures never consumed a provider send, so a later signup
    // visit may try again. Other failures keep the claim to prevent duplicates.
    if (sent.reason === "not_configured") {
      await db().from("notifications").delete().eq("id", input.userId).eq("type", WELCOME_EMAIL_DELIVERY_TYPE);
    }
    console.error("[welcome-email] Member delivery failed", sent.error ?? sent.reason);
  }
  return sent;
}

export async function sendWelcomeEmailTest(to: string) {
  const message = buildWelcomeEmail("Liran");
  return sendResendMessage({
    to,
    from: WELCOME_EMAIL_FROM,
    replyTo: WELCOME_EMAIL_REPLY_TO,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}
