import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { externalImageUrl } from "@/lib/public-image-url";

const FALLBACK = "/og/default-gathering.jpg";

// Public share image for a published event: a stable URL (no expiring token) that
// streams the cover photo, falling back to the Oka banner. Exposes no private data.
export const Route = createFileRoute("/og/event/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const fallback = () => Response.redirect(new URL(FALLBACK, request.url).toString(), 302);
        const slug = z.string().trim().min(1).max(120).safeParse(params.slug);
        if (!slug.success) return fallback();
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: ev } = await supabaseAdmin
            .from("events").select("photo_url").eq("join_slug", slug.data).eq("status", "published").maybeSingle();
          const path = ev?.photo_url;
          if (!path) return fallback();
          // Preserve externally hosted images without making server-side requests to them.
          const external = externalImageUrl(path);
          if (external) return Response.redirect(external, 302);
          const { authorizedPublicImagePaths } = await import("@/server/public-images.server");
          if (!(await authorizedPublicImagePaths(supabaseAdmin, [path])).includes(path)) return fallback();
          // WhatsApp drops preview images over ~300 KB, so serve a resized rendition.
          const LIMIT = 280 * 1024;
          const load = async (width: number | null) => {
            const { data } = await supabaseAdmin.storage.from("avatars").createSignedUrl(
              path, 300, width ? { transform: { width, resize: "contain", quality: 70 } } : undefined,
            );
            if (!data?.signedUrl) return null;
            const src = new URL(data.signedUrl);
            const storageOrigin = process.env["SUPABASE_URL"];
            if (!storageOrigin || src.origin !== new URL(storageOrigin).origin) return null;
            // Cloudflare Workers rejects `redirect: "error"`; use "manual" and reject 3xx ourselves.
            const res = await fetch(src, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
            const type = res.headers.get("content-type") ?? "";
            if (res.status >= 300 && res.status < 400) return null;
            if (!res.ok || !type.startsWith("image/")) return null;
            return { type, buf: await res.arrayBuffer() };
          };
          let img: { type: string; buf: ArrayBuffer } | null = null;
          for (const w of [360, 300]) {
            img = await load(w);
            if (!img || img.buf.byteLength <= LIMIT) break;
          }
          if (!img) return fallback();
          return new Response(img.buf, {
            headers: { "Content-Type": img.type, "Content-Length": String(img.buf.byteLength), "Cache-Control": "public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400" },
          });
        } catch {
          return fallback();
        }
      },
    },
  },
});
