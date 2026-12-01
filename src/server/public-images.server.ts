import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { externalImageUrl, isStoredDisplayImage } from "@/lib/public-image-url";

/** Database provenance, not a user-editable catalog reference, authorizes signing. */
export async function authorizedPublicImagePaths(client: SupabaseClient<Database>, paths: string[]) {
  const stored = [...new Set(paths.filter(isStoredDisplayImage))];
  if (!stored.length) return [];
  const { data, error } = await client.rpc("authorized_public_avatar_paths", { _paths: stored });
  return error ? [] : (data ?? []).filter((path) => stored.includes(path));
}

export async function publicImageSigner(client: SupabaseClient<Database>, paths: Array<string | null | undefined>) {
  const approved = await authorizedPublicImagePaths(client, paths.filter((p): p is string => !!p));
  const urls = new Map<string, string>();
  if (approved.length) {
    const { data } = await client.storage.from("avatars").createSignedUrls(approved, 300);
    data?.forEach((item) => { if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl); });
  }
  return (path: string | null | undefined) => path ? externalImageUrl(path) ?? urls.get(path) ?? null : null;
}