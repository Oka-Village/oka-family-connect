/** One card per member on the main skills feed: keeps each owner's first (newest) skill and counts the rest. */
export function onePerOwner<T extends { owner_id: string }>(skills: T[]): Array<T & { moreCount: number }> {
  const seen = new Map<string, T & { moreCount: number }>();
  for (const s of skills) {
    const hit = seen.get(s.owner_id);
    if (hit) hit.moreCount += 1;
    else seen.set(s.owner_id, { ...s, moreCount: 0 });
  }
  return [...seen.values()];
}
