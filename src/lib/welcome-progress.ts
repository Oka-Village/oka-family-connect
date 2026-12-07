/** Browser-only presentation progress; never grants membership or changes a profile. */
export const welcomeProgressKey = (memberId: string) => `oka:welcome-completed:${memberId}`;
export const welcomeHomeVisitsKey = (memberId: string) => `oka:welcome-home-visits:${memberId}`;
export const welcomeHomeSessionKey = (memberId: string) => `oka:welcome-home-session:${memberId}`;

export function hasCompletedWelcome(storage: Pick<Storage, "getItem">, memberId: string): boolean {
  try { return storage.getItem(welcomeProgressKey(memberId)) === "1"; }
  catch { return false; }
}

export function completeWelcome(storage: Pick<Storage, "setItem">, memberId: string): void {
  try { storage.setItem(welcomeProgressKey(memberId), "1"); }
  catch { /* Closing still works when browser storage is unavailable. */ }
}

export function getHomeVisitCount(storage: Pick<Storage, "getItem">, memberId: string): number {
  try {
    const raw = storage.getItem(welcomeHomeVisitsKey(memberId));
    const n = raw == null ? 0 : Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

/** Increments the persistent home-visit count at most once per browser session. */
export function recordHomeVisit(
  persistent: Pick<Storage, "getItem" | "setItem">,
  session: Pick<Storage, "getItem" | "setItem">,
  memberId: string,
): number {
  const current = getHomeVisitCount(persistent, memberId);
  try {
    if (session.getItem(welcomeHomeSessionKey(memberId)) === "1") return current;
    session.setItem(welcomeHomeSessionKey(memberId), "1");
  } catch {
    return current;
  }
  const next = current + 1;
  try { persistent.setItem(welcomeHomeVisitsKey(memberId), String(next)); }
  catch { /* Visit counting is best-effort presentation only. */ }
  return next;
}

export function shouldOfferWelcome(input: {
  visitCount: number;
  completed: boolean;
  hasSkills: boolean;
}): boolean {
  return input.visitCount >= 2 && !input.completed && !input.hasSkills;
}
