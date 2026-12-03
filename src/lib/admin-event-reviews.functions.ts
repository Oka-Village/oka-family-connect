import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getAdminEventReviews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    eventId: z.string().uuid(),
    page: z.number().int().min(0).default(0),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: allowed, error: roleError } = await supabase.rpc("has_role", {
      _user_id: userId, _role: "admin",
    });
    if (roleError || allowed !== true) throw new Error("Forbidden");

    const pageSize = 20;
    const { data: rows, count, error } = await supabase
      .from("event_reviews")
      .select("id,self_attended,completed,rating,comment,created_at,profile:profiles!event_reviews_user_id_fkey(display_name)", { count: "exact" })
      .eq("event_id", data.eventId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(data.page * pageSize, (data.page + 1) * pageSize - 1);
    if (error) throw new Error(error.message);
    return {
      rows: (rows ?? []).map((row) => ({
        id: row.id,
        memberName: row.profile?.display_name?.trim() || "Member",
        selfAttended: row.self_attended,
        completed: row.completed,
        rating: row.rating,
        comment: row.comment,
        createdAt: row.created_at,
      })),
      total: count ?? 0,
      pageSize,
    };
  });