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
    timeZoneName: "short",
  } as Intl.DateTimeFormatOptions).format(new Date(iso));
}

function useViewerZone() {
  const [zone, setZone] = useState<string | null>(null);
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  return zone;
}

/** Encounter time in the viewer's own zone (with zone label); host zone until hydrated. */
export function PodTime({ startsAt, timezone, withDate = false }: { startsAt: string; timezone?: string | null | undefined; withDate?: boolean }) {
  const viewer = useViewerZone();
  const zone = validZone(viewer) ?? validZone(timezone) ?? "UTC";
  return <span suppressHydrationWarning>{fmt(startsAt, zone, withDate)}</span>;
}

/** "Host time: 7:00 AM MST (America/Phoenix)", shown only when it differs from the viewer's zone. */
export function PodHostTime({ startsAt, timezone }: { startsAt: string; timezone?: string | null | undefined }) {
  const viewer = useViewerZone();
  const host = validZone(timezone) ?? "UTC";
  if (!viewer || viewer === host) return <span>Shown in {host.replace(/_/g, " ")} time</span>;
  return <span>Your time · Host time: {fmt(startsAt, host, false)} ({host.replace(/_/g, " ")})</span>;
}
