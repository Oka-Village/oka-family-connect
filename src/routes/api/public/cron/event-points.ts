import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { z } from "zod";

const bodySchema = z
  .object({
    kind: z.enum(["signals", "reviews", "statements", "all"]),
  })
  .strict();

export const Route = createFileRoute("/api/public/cron/event-points")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
        const { handleEventPointsJobs } = await import("@/server/event-points.server");
        const extended = request as Request & { waitUntil?: (task: Promise<unknown>) => void };
        if (extended.waitUntil) {
          extended.waitUntil(
            handleEventPointsJobs(parsed.data.kind).catch((error) => {
              console.error(error);
            }),
          );
          return Response.json({ ok: true, accepted: true }, { status: 202 });
        }
        try {
          const result = await handleEventPointsJobs(parsed.data.kind);
          return Response.json(result, { status: 200 });
        } catch (error) {
          console.error(error);
          return Response.json({ ok: false }, { status: 500 });
        }
      },
    },
  },
});
