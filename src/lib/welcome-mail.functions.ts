import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { WELCOME_EMAIL_FROM, WELCOME_EMAIL_REPLY_TO, WELCOME_EMAIL_TEST_RECIPIENT, welcomeEmailAutomationEnabled } from "@/lib/welcome-email";

type RoleReader = {
  rpc: (name: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null; error: { message: string } | null }>;
};

export async function assertWelcomeEmailAdmin(supabase: RoleReader, userId: string) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error("We couldn't verify your admin access. Please try again.");
  if (!isAdmin) throw new Error("Only admins can send the welcome email test.");
}

export const getWelcomeEmailSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertWelcomeEmailAdmin(context.supabase, context.userId);
    return {
      automatic: welcomeEmailAutomationEnabled(process.env["WELCOME_EMAILS_ENABLED"]),
      from: WELCOME_EMAIL_FROM,
      replyTo: WELCOME_EMAIL_REPLY_TO,
      testRecipient: WELCOME_EMAIL_TEST_RECIPIENT,
    };
  });

export const sendWelcomeEmailTestFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertWelcomeEmailAdmin(context.supabase, context.userId);
    const { sendWelcomeEmailTest } = await import("@/server/welcome-mail.server");
    const result = await sendWelcomeEmailTest(WELCOME_EMAIL_TEST_RECIPIENT);
    if (!result.ok) throw new Error(result.reason === "not_configured" ? "Email sending is not configured." : result.error ?? "The test email could not be sent.");
    return { ok: true as const, to: WELCOME_EMAIL_TEST_RECIPIENT, id: result.id };
  });
