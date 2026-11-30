import { podAvatarSrc } from "@/lib/pods/mock-data";

/** Raw storage paths must be signed by the authenticated read, never treated as illustration keys. */
export function podAvatarUrl(source: string | null | undefined): string | null {
  if (!source) return null;
  if (/^https?:\/\//i.test(source) || source.startsWith("/")) return source;
  if (/^[a-z][a-z-]*$/.test(source)) return podAvatarSrc(source);
  return null;
}