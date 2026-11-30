import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const answer = z.union([z.string().max(5000), z.array(z.string().max(200)).max(20)]);

const ApplicationInput = z.object({
  answers: z.record(z.string().max(60), answer).refine((a) => Object.keys(a).length <= 40, "Too many answers"),
  acceptanceName: z.string().trim().min(1).max(200),
  newsOptIn: z.boolean(),
});

const NO_MEMBER_MESSAGE =
  "No registered member found with this email. Please ask them to sign up first.";

/** Public: applicants may be signed out. Stores a non-binding application for admin review only. */
export const submitFacilitatorApplication = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ApplicationInput.parse(input))
  .handler(async ({ data }) => {
    const str = (k: string) => (typeof data.answers[k] === "string" ? (data.answers[k] as string).trim() : "");
    const legal_name = str("legalName");
    const email = str("email");
    if (!legal_name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Please add your full name and a valid email before submitting.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("facilitator_applications").insert({
      legal_name: legal_name.slice(0, 200),
      public_name: str("publicName").slice(0, 200) || null,
      email: email.slice(0, 320),
      answers: data.answers,
      acceptance_name: data.acceptanceName,
      news_opt_in: data.newsOptIn,
    });
    if (error) throw new Error("We couldn’t send your application. Please try again.");
    return { ok: true };
  });

type AuthListClient = {
  auth: {
    admin: {
      listUsers: (options: { page: number; perPage: number }) => Promise<{
        data: { users: { id: string; email?: string | null }[] };
        error: { message: string } | null;
      }>;
    };
  };
};

/** Find an auth user by email (case-insensitive). Emails live on auth accounts, not profiles. */
async function findAuthUserIdByEmail(client: AuthListClient, email: string): Promise<string | null> {
  const target = email.trim().toLowerCase();
  for (let page = 1; ; page++) {
    const res = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (res.error) throw new Error("We couldn't look up members by email. Please try again.");
    const match = res.data.users.find((u) => (u.email ?? "").toLowerCase() === target);
    if (match) return match.id;
    if (res.data.users.length < 1000) return null;
  }
}

/** Admin-only: grant facilitator role when the applicant email already matches a registered member. */
export const approveFacilitatorApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ applicationId: z.string().uuid() }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) throw new Error("Only admins can approve facilitator applications.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const found = await supabaseAdmin
      .from("facilitator_applications")
      .select("id,email,status")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (found.error) throw new Error("We couldn't read that application. Please try again.");
    if (!found.data) throw new Error("Application not found.");

    const userId = await findAuthUserIdByEmail(supabaseAdmin, found.data.email);
    if (!userId) throw new Error(NO_MEMBER_MESSAGE);

    const role = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: "facilitator" }, { onConflict: "user_id,role", ignoreDuplicates: true });
    if (role.error) throw new Error("We couldn't grant the facilitator role. Please try again.");

    const updated = await supabaseAdmin
      .from("facilitator_applications")
      .update({ status: "approved", submitted_by: userId })
      .eq("id", data.applicationId);
    if (updated.error) throw new Error("We couldn't mark that application as approved. Please try again.");

    return { ok: true as const, userId };
  });
