import { createFileRoute } from "@tanstack/react-router";

import {
  authenticateNewsletterSubscribeRequest,
  newsletterCorsHeaders,
} from "@/integrations/supabase/newsletter-auth";
import { newsletterSubscribeInputSchema } from "@/lib/newsletter";

export const Route = createFileRoute("/api/public/newsletter/subscribe")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) =>
        new Response(null, { status: 204, headers: newsletterCorsHeaders(request) }),
      POST: async ({ request }) => {
        const cors = newsletterCorsHeaders(request);
        const denied = await authenticateNewsletterSubscribeRequest(request);
        if (denied) {
          const body = await denied.text();
          return new Response(body, { status: denied.status, headers: cors });
        }

        const parsed = newsletterSubscribeInputSchema.safeParse(
          await request.json().catch(() => null),
        );
        if (!parsed.success) {
          // Generic shape — avoid leaking validation detail that aids enumeration.
          return Response.json({ ok: false }, { status: 400, headers: cors });
        }

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { upsertNewsletterSubscriber } = await import("@/server/newsletter.server");
          await upsertNewsletterSubscriber(supabaseAdmin, {
            email: parsed.data.email,
            source: parsed.data.source,
            optedIn: parsed.data.optedIn,
            memberId: parsed.data.memberId ?? null,
            ...(parsed.data.consentVersion === undefined ? {} : { consentVersion: parsed.data.consentVersion }),
          });
        } catch {
          return Response.json({ ok: false }, { status: 500, headers: cors });
        }

        return Response.json({ ok: true }, { status: 200, headers: cors });
      },
    },
  },
});
