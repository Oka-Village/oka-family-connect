import { useEffect, useState } from "react";

function validZone(zone: string | null | undefined) {
  if (!zone) return null;
  try { new Intl.DateTimeFormat("en-US", { timeZone: zone }).format(); return zone; } catch { return null; }
}

function fmt(iso: string, zone: string, withDate: boolean) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    ...(withDate ? { weekday: "short", month: "short", day: "numeric" } : {}),
    hour: "numeric",
    minute: "2-digit",
  } as Intl.DateTimeFormatOptions).format(new Date(iso));
}

function useViewerZone() {
  const [zone, setZone] = useState<string | null>(null);
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  return zone;
}

/**
 * Viewer's time labelled "your time"; with showHost, a second line "11:00 AM · Host time"
 * when the host zone differs. Host zone until hydrated.
 */
export function PodTime({ startsAt, timezone, withDate = false, showHost = true }: { startsAt: string; timezone?: string | null | undefined; withDate?: boolean; showHost?: boolean }) {
  const viewer = validZone(useViewerZone());
  const host = validZone(timezone) ?? "UTC";
  if (!viewer) return <span suppressHydrationWarning>{fmt(startsAt, host, withDate)}</span>;
  return (
    <span suppressHydrationWarning>
      {fmt(startsAt, viewer, withDate)} · your time
      {showHost && viewer !== host ? <span className="block">{fmt(startsAt, host, false)} · Host time</span> : null}
    </span>
  );
}

/** "11:00 AM · Host time", only when it differs from the viewer's zone. */
export function PodHostTime({ startsAt, timezone }: { startsAt: string; timezone?: string | null | undefined }) {
  const viewer = validZone(useViewerZone());
  const host = validZone(timezone) ?? "UTC";
  if (!viewer || viewer === host) return null;
  return <span>{fmt(startsAt, host, false)} · Host time</span>;
}
