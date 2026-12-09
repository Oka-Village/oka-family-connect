import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { z } from "zod";

export const Route = createFileRoute("/api/public/cron/reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const parsed = z.object({ kind: z.enum(["event_reminders", "trial_ending"]) }).strict()
          .safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
        const run = parsed.data.kind === "trial_ending"
          ? async () => {
              const { handleTrialEndingReminders } = await import("@/server/trial-reminders.server");
              return handleTrialEndingReminders();
            }
          : async () => {
              const { handleEventReminders } = await import("@/server/event-reminders.server");
              return handleEventReminders();
            };
        const extended = request as Request & { waitUntil?: (task: Promise<unknown>) => void };
        if (extended.waitUntil) {
          extended.waitUntil(run());
          return Response.json({ ok: true, accepted: true }, { status: 202 });
        }
        // Local development has no Worker lifetime extension.
        return run();
      },
    },
  },
});