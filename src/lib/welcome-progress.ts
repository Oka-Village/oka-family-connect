/** Browser-only presentation progress; never grants membership or changes a profile. */
export const welcomeProgressKey = (memberId: string) => `oka:welcome-completed:${memberId}`;

export function hasCompletedWelcome(storage: Pick<Storage, "getItem">, memberId: string): boolean {
  try { return storage.getItem(welcomeProgressKey(memberId)) === "1"; }
  catch { return false; }
}

export function completeWelcome(storage: Pick<Storage, "setItem">, memberId: string): void {
  try { storage.setItem(welcomeProgressKey(memberId), "1"); }
  catch { /* Closing still works when browser storage is unavailable. */ }
}