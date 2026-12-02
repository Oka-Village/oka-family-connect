import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

async function callerIsStaff(supabase: SupabaseClient<Database>, userId: string) {
  const [admin, moderator] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "moderator" }),
  ]);
  return admin.data === true || moderator.data === true;
}

async function callerManagesEvent(
  supabase: SupabaseClient<Database>,
  eventId: string,
  userId: string,
) {
  const { data: event, error } = await supabase
    .from("events")
    .select("host_id,created_by")
    .eq("id", eventId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!event) throw new Error("This event isn't available.");
  const staff = await callerIsStaff(supabase, userId);
  const manager = event.host_id === userId || event.created_by === userId;
  return { event, staff, allowed: manager || staff };
}

const eventIdSchema = z.object({ eventId: z.string().uuid() });

/** Record one share per member per event. Rebuild runs inside the RPC (SECURITY DEFINER). */
export const recordEventShareFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => eventIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: inserted, error } = await context.supabase.rpc("record_event_share", {
      _event_id: data.eventId,
    });
    if (error) throw new Error(error.message);
    // rebuild_event_point_actions is service_role only; record_event_share rebuilds itself.
    return { recorded: inserted === true };
  });

const reviewSchema = z.object({
  eventId: z.string().uuid(),
  selfAttended: z.boolean(),
  completed: z.boolean().nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  comment: z.string().max(4000).optional(),
});

export const upsertEventReviewFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => reviewSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.rpc("upsert_event_review", {
      _event_id: data.eventId,
      _self_attended: data.selfAttended,
      ...(data.selfAttended && data.completed != null ? { _completed: data.completed } : {}),
      ...(data.selfAttended && data.rating != null ? { _rating: data.rating } : {}),
      _comment: data.selfAttended ? (data.comment ?? "") : "",
    });
    if (error) throw new Error(error.message);
    return row;
  });

export const getEventReviewFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => eventIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [eventRes, reviewRes, rsvpRes] = await Promise.all([
      supabase.from("events").select("id,title,ends_at,starts_at,status").eq("id", data.eventId).maybeSingle(),
      supabase
        .from("event_reviews")
        .select("id,event_id,user_id,self_attended,completed,rating,comment,created_at,updated_at")
        .eq("event_id", data.eventId)
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("event_rsvps")
        .select("status,attended")
        .eq("event_id", data.eventId)
        .eq("user_id", userId)
        .maybeSingle(),
    ]);
    if (eventRes.error) throw new Error(eventRes.error.message);
    if (!eventRes.data) throw new Error("This event isn't available.");
    if (reviewRes.error) throw new Error(reviewRes.error.message);
    if (rsvpRes.error) throw new Error(rsvpRes.error.message);

    const rsvp = rsvpRes.data;
    const going = rsvp?.status === "going" || rsvp?.status === "awaiting_reconfirmation";
    return {
      event: {
        id: eventRes.data.id,
        title: eventRes.data.title,
        endsAt: eventRes.data.ends_at ?? eventRes.data.starts_at,
        status: eventRes.data.status,
      },
      review: reviewRes.data,
      eligibility: {
        hasRsvp: Boolean(rsvp),
        going: Boolean(going),
        attended: rsvp?.attended === true,
      },
    };
  });

const walkInSchema = z.object({
  eventId: z.string().uuid(),
  userId: z.string().uuid(),
  displayName: z.string().trim().min(1).max(120).optional(),
});

/** Host/staff walk-in: ensure going RSVP + attended. Freeze/rebuild are service_role-only (cron). */
export const addEventWalkInFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => walkInSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const access = await callerManagesEvent(supabase, data.eventId, userId);
    if (!access.allowed) throw new Error("Only the host and admins can add walk-ins.");

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id,display_name")
      .eq("id", data.userId)
      .maybeSingle();
    if (profileError) throw new Error(profileError.message);
    if (!profile) throw new Error("No member found for that id.");

    // Hosts can update attended on existing rows; inserting another member's RSVP needs service role.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: existingError } = await supabaseAdmin
      .from("event_rsvps")
      .select("id,status,attended")
      .eq("event_id", data.eventId)
      .eq("user_id", data.userId)
      .maybeSingle();
    if (existingError) throw new Error(existingError.message);

    if (existing) {
      const { error } = await supabase
        .from("event_rsvps")
        .update({ status: "going", attended: true, status_changed_at: new Date().toISOString() })
        .eq("event_id", data.eventId)
        .eq("user_id", data.userId);
      if (error) {
        const { error: adminError } = await supabaseAdmin
          .from("event_rsvps")
          .update({ status: "going", attended: true, status_changed_at: new Date().toISOString() })
          .eq("event_id", data.eventId)
          .eq("user_id", data.userId);
        if (adminError) throw new Error(adminError.message);
      }
    } else {
      const { error } = await supabaseAdmin.from("event_rsvps").insert({
        event_id: data.eventId,
        user_id: data.userId,
        status: "going",
        attended: true,
      });
      if (error) throw new Error(error.message);
    }

    return {
      userId: data.userId,
      displayName: data.displayName ?? profile.display_name ?? "Member",
      attended: true,
    };
  });

const correctionSchema = z.object({
  eventId: z.string().uuid(),
  userId: z.string().uuid(),
  newAttended: z.boolean(),
  reason: z.string().trim().min(1).max(1000),
});

export const submitAttendanceCorrectionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => correctionSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const access = await callerManagesEvent(supabase, data.eventId, userId);
    if (!access.allowed) throw new Error("Only the host and admins can submit attendance corrections.");

    const { data: rsvp, error: rsvpError } = await supabase
      .from("event_rsvps")
      .select("attended")
      .eq("event_id", data.eventId)
      .eq("user_id", data.userId)
      .maybeSingle();
    if (rsvpError) throw new Error(rsvpError.message);
    if (!rsvp) throw new Error("That member doesn't have an RSVP for this event.");

    const { data: row, error } = await supabase
      .from("event_attendance_corrections")
      .insert({
        event_id: data.eventId,
        user_id: data.userId,
        previous_attended: rsvp.attended,
        new_attended: data.newAttended,
        reason: data.reason,
        status: "pending",
      })
      .select("id,event_id,user_id,previous_attended,new_attended,reason,status,created_at")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

const approveSchema = z.object({
  correctionId: z.string().uuid(),
  approve: z.boolean(),
});

export const approveAttendanceCorrectionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => approveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const staff = await callerIsStaff(supabase, userId);
    if (!staff) throw new Error("Only staff can review attendance corrections.");

    const { data: correction, error: readError } = await supabase
      .from("event_attendance_corrections")
      .select("id,event_id,user_id,new_attended,status")
      .eq("id", data.correctionId)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!correction) throw new Error("Correction not found.");
    if (correction.status !== "pending") throw new Error("This correction was already reviewed.");

    const status = data.approve ? "approved" : "rejected";
    const reviewedAt = new Date().toISOString();

    if (data.approve) {
      const { error: attendedError } = await supabase
        .from("event_rsvps")
        .update({ attended: correction.new_attended })
        .eq("event_id", correction.event_id)
        .eq("user_id", correction.user_id);
      if (attendedError) {
        // Moderators may lack the attended UPDATE policy (admin-only); fall back to service role.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error: adminError } = await supabaseAdmin
          .from("event_rsvps")
          .update({ attended: correction.new_attended })
          .eq("event_id", correction.event_id)
          .eq("user_id", correction.user_id);
        if (adminError) throw new Error(adminError.message);
      }
    }

    const { data: updated, error } = await supabase
      .from("event_attendance_corrections")
      .update({
        status,
        reviewed_by: userId,
        reviewed_at: reviewedAt,
      })
      .eq("id", data.correctionId)
      .eq("status", "pending")
      .select("id,event_id,user_id,previous_attended,new_attended,reason,status,reviewed_by,reviewed_at")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!updated) throw new Error("Couldn't update this correction.");
    return updated;
  });

const monthIdSchema = z.object({
  monthId: z.string().regex(/^\d{4}-\d{2}$/),
});

const refreshProvisionalSchema = monthIdSchema.extend({
  eligibleRevenueCents: z.number().int().nonnegative().nullable().optional(),
});

/** Staff: rebuild provisional statement (+ optional eligible revenue override). */
export const refreshProvisionalStatementFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => refreshProvisionalSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const staff = await callerIsStaff(supabase, userId);
    if (!staff) throw new Error("Only staff can refresh provisional statements.");

    const args: { _period_month: string; _eligible_revenue_cents?: number } = {
      _period_month: data.monthId,
    };
    if (data.eligibleRevenueCents != null) {
      args._eligible_revenue_cents = data.eligibleRevenueCents;
    }

    const { data: row, error } = await supabase.rpc("upsert_provisional_event_points_statement", args);
    if (error) {
      const { classifyEventPointsRpcError } = await import("@/data/open-accounting/event-points-live");
      throw new Error(classifyEventPointsRpcError(error.message).message);
    }
    return row;
  });

/** Staff: finalize a provisional month after the review window. */
export const finalizeStatementFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => monthIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const staff = await callerIsStaff(supabase, userId);
    if (!staff) throw new Error("Only staff can finalize event-points statements.");
    const { isEventPointsCutoverMonth } = await import("@/lib/open-accounting/event-points");
    if (!isEventPointsCutoverMonth(data.monthId)) {
      throw new Error("This month is before the Event Points v1 cutover and stays on legacy contribution rules.");
    }

    const { data: row, error } = await supabase.rpc("finalize_event_points_statement", {
      _period_month: data.monthId,
    });
    if (error) {
      const { classifyEventPointsRpcError } = await import("@/data/open-accounting/event-points-live");
      throw new Error(classifyEventPointsRpcError(error.message).message);
    }
    return row;
  });
