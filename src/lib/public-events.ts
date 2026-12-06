import type { EventFilters, EventRow } from "./events";
import { compareActiveEvents, isEventPast, isEventStillActive } from "./event-live";

export function isPublicEventRoute(path: string): boolean {
  return path === "/events" || /^\/events\/day\/\d{4}-\d{2}-\d{2}$/.test(path) || /^\/events\/(?!new$|edit$|day$)[^/]+$/.test(path);
}

export type EventFetchOptions = { past?: boolean; rangeStart?: string; rangeEnd?: string; limit?: number; includeCancelled?: boolean };

export function filterPublicEvents(events: EventRow[], filters: EventFilters, opts: EventFetchOptions = {}, now = new Date()): EventRow[] {
  const nowIso = now.toISOString();
  const from = filters.from ? new Date(`${filters.from}T00:00`).toISOString() : nowIso;
  const to = filters.to ? new Date(`${filters.to}T23:59:59`).toISOString() : null;
  const lower = from < nowIso ? nowIso : from;
  const lowerIsNow = lower === nowIso;
  return events.filter((e) => {
    if (e.status !== "published" || (filters.type && e.event_type !== filters.type) || (filters.format && e.format !== filters.format)) return false;
    if (opts.rangeStart && opts.rangeEnd) return e.starts_at >= opts.rangeStart && e.starts_at < opts.rangeEnd;
    if (opts.past) return isEventPast(e, now) && (!filters.from || e.starts_at >= from);
    // Keep until effective end so a live session stays on the upcoming list.
    if (!isEventStillActive(e, now)) return false;
    if (to && e.starts_at >= to) return false;
    if (e.starts_at >= lower) return true;
    return lowerIsNow && e.starts_at < nowIso;
  }).sort((a, b) => {
    if (opts.past && !opts.rangeStart) return b.starts_at.localeCompare(a.starts_at);
    return compareActiveEvents(a, b, now);
  }).slice(0, opts.limit ?? 100);
}
