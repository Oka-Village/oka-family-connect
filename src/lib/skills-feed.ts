/** One card per member on the main skills feed: keeps each owner's first (newest) skill and lists the rest. */
export function onePerOwner<T extends { owner_id: string }>(skills: T[]): Array<T & { moreCount: number; others: T[] }> {
  const seen = new Map<string, T & { moreCount: number; others: T[] }>();
  for (const s of skills) {
    const hit = seen.get(s.owner_id);
    if (hit) { hit.moreCount += 1; hit.others.push(s); }
    else seen.set(s.owner_id, { ...s, moreCount: 0, others: [] });
  }
  return [...seen.values()];
}
