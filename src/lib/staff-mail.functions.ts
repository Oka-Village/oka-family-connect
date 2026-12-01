import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { STAFF_MAIL_SELECTED_CAP, parseReplyToEmails, type StaffMailMode } from "@/lib/staff-mail";

async function callerIsStaff(supabase: SupabaseClient<Database>, userId: string) {
  const [admin, moderator] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "moderator" }),
  ]);
  return admin.data === true || moderator.data === true;
}

const contentSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20_000),
  replyTo: z.array(z.string().max(254)).max(20).optional().transform((list, ctx) => {
    const parsed = parseReplyToEmails(list);
    if (!parsed.ok) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Invalid Reply-To: ${parsed.invalid.join(", ")}` });
      return z.NEVER;
    }
    return parsed.emails;
  }),
});

const audienceSchema = z.object({
  mode: z.enum(["all", "selected"]),
  memberIds: z.array(z.string().uuid()).max(STAFF_MAIL_SELECTED_CAP).optional(),
});

export const countStaffMailAudienceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => audienceSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (!(await callerIsStaff(context.supabase, context.userId))) {
      return { recipients: 0, from: null as string | null, replyTo: [] as string[] };
    }
    if (data.mode === "selected" && !(data.memberIds?.length)) {
      const { STAFF_MAIL_FROM, STAFF_MAIL_REPLY_TO } = await import("@/lib/staff-mail");
      return { recipients: 0, from: STAFF_MAIL_FROM, replyTo: [...STAFF_MAIL_REPLY_TO] };
    }
    const { countStaffMailAudience } = await import("@/server/staff-mail.server");
    return countStaffMailAudience({ mode: data.mode as StaffMailMode, memberIds: data.memberIds });
  });

export const testSendStaffMailFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => contentSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (!(await callerIsStaff(context.supabase, context.userId))) throw new Error("Staff access required");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: user, error } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const email = user.user?.email;
    if (error || !email) throw new Error("Your account has no email address for a test send.");
    const { data: profile } = await context.supabase.from("profiles").select("display_name").eq("id", context.userId).maybeSingle();
    const { sendStaffMailTestTo } = await import("@/server/staff-mail.server");
    const result = await sendStaffMailTestTo({
      to: email,
      recipientKey: context.userId,
      displayName: profile?.display_name ?? null,
      subject: data.subject,
      body: data.body,
      replyTo: data.replyTo,
    });
    if (!result.ok && result.skipped) throw new Error("Couldn't send the test email.");
    if (!result.ok) throw new Error("Couldn't send the test email.");
    return { ok: true as const, skipped: result.skipped };
  });

export const sendStaffMailFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => contentSchema.extend({
    confirm: z.literal(true),
    mode: z.enum(["all", "selected"]),
    memberIds: z.array(z.string().uuid()).max(STAFF_MAIL_SELECTED_CAP).optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    if (!(await callerIsStaff(context.supabase, context.userId))) throw new Error("Staff access required");
    if (data.mode === "selected" && !(data.memberIds?.length)) {
      throw new Error("Select at least one member to send.");
    }
    const { dispatchStaffMail } = await import("@/server/staff-mail.server");
    return dispatchStaffMail({
      mode: data.mode,
      subject: data.subject,
      body: data.body,
      memberIds: data.memberIds,
      replyTo: data.replyTo,
    });
  });
