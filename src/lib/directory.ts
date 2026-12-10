import { supabase } from "@/integrations/supabase/client";
import { parseMemberBadgeSignals, type MemberBadgeId, type MemberBadgeSignals } from "@/lib/member-badges";

export const DIRECTORY_PAGE_SIZE = 24;

export type DirectoryMember = {
  id: string;
  display_name: string | null;
  photo_url: string | null;
  location: string | null;
  intentions: string[];
  created_at: string;
  photo?: string | null;
  crest_rank?: number;
  badges?: MemberBadgeSignals | null;
};

export type DirectoryCursor = {
  crest_rank: number;
  created_at: string;
  id: string;
} | null;

export type DirectoryFilters = {
  q: string;
  intention: string;
  location: string;
  badge: MemberBadgeId | "";
};

/** Escape characters that carry meaning in PostgREST ilike / or() filters. */
const safe = (s: string) => s.replace(/[%_\\,()*]/g, " ").trim().slice(0, 80);

/** One keyset-paginated page of members, badge-first then newest. */
export async function fetchDirectoryPage(filters: DirectoryFilters, cursor: DirectoryCursor) {
  const q = safe(filters.q);
  const loc = safe(filters.location);
  const { data, error } = await supabase.rpc("list_directory_members", {
    ...(q ? { _q: q } : {}),
    ...(loc ? { _location: loc } : {}),
    ...(filters.intention ? { _intention: filters.intention } : {}),
    ...(filters.badge ? { _badge: filters.badge } : {}),
    _limit: DIRECTORY_PAGE_SIZE,
    ...(cursor ? {
      _cursor_rank: cursor.crest_rank,
      _cursor_created_at: cursor.created_at,
      _cursor_id: cursor.id,
    } : {}),
  });
  if (error) throw error;

  const rows = (data ?? []).map((row) => ({
    id: row.id,
    display_name: row.display_name,
    photo_url: row.photo_url,
    location: row.location,
    intentions: row.intentions ?? [],
    created_at: row.created_at,
    crest_rank: row.crest_rank,
    badges: parseMemberBadgeSignals(row.badges),
  })) as DirectoryMember[];

  const page = rows.slice(0, DIRECTORY_PAGE_SIZE);

  // Batch-sign stored avatar paths in one request.
  const paths = page.map((m) => m.photo_url).filter((p): p is string => !!p && !p.startsWith("http"));
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data: urls } = await supabase.storage.from("avatars").createSignedUrls(paths, 60 * 60);
    urls?.forEach((u) => { if (u.path && u.signedUrl) signed.set(u.path, u.signedUrl); });
  }
  const members = page.map((m) => ({
    ...m,
    photo: m.photo_url?.startsWith("http") ? m.photo_url : m.photo_url ? signed.get(m.photo_url) ?? null : null,
  }));
  const last = page[page.length - 1];
  return {
    members,
    next:
      rows.length > DIRECTORY_PAGE_SIZE && last && last.crest_rank != null
        ? { crest_rank: last.crest_rank, created_at: last.created_at, id: last.id }
        : null,
  };
}
