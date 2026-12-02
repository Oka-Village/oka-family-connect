/** Browser-safe text search: case- and accent-insensitive; every word must appear in some field. */
export function normalizeSearch(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function matchesQuery(query: string | undefined | null, fields: Array<string | null | undefined>): boolean {
  const words = normalizeSearch(query ?? "").split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = normalizeSearch(fields.filter(Boolean).join(" "));
  return words.every((w) => hay.includes(w));
}
