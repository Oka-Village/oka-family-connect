/** Matches public_event_preview when ends_at is null. */
export const DEFAULT_LIVE_WINDOW_MS = 2 * 60 * 60 * 1000;

export type LiveStamp = { starts_at: string; ends_at?: string | null };

export function eventEffectiveEndMs(event: LiveStamp): number {
  if (event.ends_at) {
    const end = Date.parse(event.ends_at);
    if (!Number.isNaN(end)) return end;
  }
  const start = Date.parse(event.starts_at);
  return Number.isNaN(start) ? Number.NaN : start + DEFAULT_LIVE_WINDOW_MS;
}

/** True while the session has started and has not yet reached its effective end. */
export function isEventLive(event: LiveStamp, now: Date | number = Date.now()): boolean {
  const t = typeof now === "number" ? now : now.getTime();
  const start = Date.parse(event.starts_at);
  const end = eventEffectiveEndMs(event);
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return start <= t && t < end;
}

/** Still on the upcoming/active schedule (not yet ended). */
export function isEventStillActive(event: LiveStamp, now: Date | number = Date.now()): boolean {
  const t = typeof now === "number" ? now : now.getTime();
  const end = eventEffectiveEndMs(event);
  return !Number.isNaN(end) && end > t;
}

/** Ended — belongs in past lists. */
export function isEventPast(event: LiveStamp, now: Date | number = Date.now()): boolean {
  const t = typeof now === "number" ? now : now.getTime();
  const end = eventEffectiveEndMs(event);
  return !Number.isNaN(end) && end <= t;
}

/** Live sessions first, then by starts_at ascending. */
export function compareActiveEvents(a: LiveStamp, b: LiveStamp, now: Date | number = Date.now()): number {
  const aLive = isEventLive(a, now);
  const bLive = isEventLive(b, now);
  if (aLive !== bLive) return aLive ? -1 : 1;
  return a.starts_at.localeCompare(b.starts_at);
}
