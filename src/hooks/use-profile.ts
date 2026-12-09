// @refresh reset
import { useQuery } from "@tanstack/react-query";
import { initializeNewFlowProfile } from "@/lib/signup-flow.functions";

import { supabase } from "@/integrations/supabase/client";
import type { OkaProfile } from "@/lib/profile";

/** The signed-in member's profile row, or null while signed out. */
export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async (): Promise<OkaProfile | null> => {
      const { data: { session } } = await supabase.auth.getSession();
      const auth = { user: session?.user ?? null };
      if (!auth.user) return null;

      // No redirect result: call directly inside the async query, not another hook.
      await initializeNewFlowProfile();

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", auth.user.id)
        .maybeSingle();

      if (error) throw error;
      return (data as OkaProfile | null) ?? null;
    },
    staleTime: 5 * 60_000,
  });
}

/** Signed avatar URL for a stored photo reference (path or remote URL). */
const signedCache = new Map<string, { url: string; expires: number }>();
const CACHE_MS = 45 * 60_000; // signed links last 60 minutes

export async function resolvePhotoUrl(photoUrl: string | null): Promise<string | null> {
  if (!photoUrl) return null;
  if (photoUrl.startsWith("http")) return photoUrl;
  const hit = signedCache.get(photoUrl);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data } = await supabase.storage.from("avatars").createSignedUrl(photoUrl, 60 * 60);
  const url = data?.signedUrl ?? null;
  if (url) signedCache.set(photoUrl, { url, expires: Date.now() + CACHE_MS });
  return url;
}
