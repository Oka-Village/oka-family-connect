import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const eventIdSchema = z.object({ eventId: z.string().uuid() });

function studioErrorMessage(error: { message?: string; code?: string } | null): string {
  const message = error?.message ?? "";
  if (message.includes("FACILITATOR_STUDIO_BUSY")) {
    return "Your dedicated studio is already booked for another gathering at this time. Please pick another time or use a custom meeting link.";
  }
  if (message.includes("ALL_STUDIOS_BOOKED")) {
    return "All Oka studios are booked at this time. Pick another time or use your own link.";
  }
  if (message.includes("Not allowed")) return "You don't have permission to manage this studio booking.";
  return message || "Couldn't update the studio booking.";
}

export const assignStudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => eventIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.rpc("assign_event_studio", {
      p_event_id: data.eventId,
    });
    if (error) throw new Error(studioErrorMessage(error));
    const assigned = Array.isArray(row) ? row[0] : row;
    if (!assigned) throw new Error(studioErrorMessage({ message: "ALL_STUDIOS_BOOKED" }));
    return {
      studioId: assigned.studio_id as string,
      studioName: assigned.studio_name as string,
    };
  });

export const releaseStudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => eventIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("release_event_studio", {
      p_event_id: data.eventId,
    });
    if (error) throw new Error(studioErrorMessage(error));
    return { ok: true as const };
  });

export const checkStudioAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    startsAt: z.string().min(1),
    endsAt: z.string().nullable().optional(),
    excludeEventId: z.string().uuid().optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: available, error } = await context.supabase.rpc("studio_slot_available", {
      p_starts: data.startsAt,
      ...(data.endsAt ? { p_ends: data.endsAt } : {}),
      ...(data.excludeEventId ? { p_exclude_event_id: data.excludeEventId } : {}),
    });
    if (error) throw new Error(studioErrorMessage(error));
    return { available: available === true };
  });

export const getHostStudioLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => eventIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("get_event_host_studio_link", {
      p_event_id: data.eventId,
    });
    if (error) throw new Error(studioErrorMessage(error));
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row?.host_link) return null;
    return {
      studioName: row.studio_name as string,
      hostLink: row.host_link as string,
    };
  });

export const getCallerDedicatedStudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: rows, error } = await context.supabase.rpc("get_caller_dedicated_studio");
    if (error) throw new Error(studioErrorMessage(error));
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row?.studio_id) return null;
    return {
      studioId: row.studio_id as string,
      studioName: row.studio_name as string,
    };
  });
