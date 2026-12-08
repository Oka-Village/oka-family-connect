/** Meeting platforms stored on event_locations.meeting_platform. */
export type MeetingPlatform = "riverside" | "zoom" | "google_meet" | "other";

const PLATFORM_LABELS: Record<MeetingPlatform, string> = {
  riverside: "Riverside",
  zoom: "Zoom",
  google_meet: "Google Meet",
  other: "Other",
};

/** Infer platform from a custom meeting URL (custom-link path only). */
export function detectMeetingPlatform(url: string): Exclude<MeetingPlatform, "riverside"> {
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    if (host === "zoom.us" || host.endsWith(".zoom.us")) return "zoom";
    if (host === "meet.google.com" || host.endsWith(".meet.google.com")) return "google_meet";
  } catch {
    /* fall through */
  }
  return "other";
}

export function meetingPlatformLabel(platform: string | null | undefined): string | null {
  if (!platform) return null;
  return PLATFORM_LABELS[platform as MeetingPlatform] ?? null;
}

/** True when a guest link looks like an Oka Riverside studio URL. */
export function isRiversideGuestLink(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return host === "riverside.com" && parsed.pathname.toLowerCase().includes("/studio/oka-studio-");
  } catch {
    return false;
  }
}

/**
 * Half-open overlap matching Postgres tstzrange(..., '[)').
 * Adjacent ranges (2–3pm and 3–4pm) do not overlap.
 */
export function rangesOverlap(
  aStart: Date | string | number,
  aEnd: Date | string | number,
  bStart: Date | string | number,
  bEnd: Date | string | number,
): boolean {
  const as = new Date(aStart).getTime();
  const ae = new Date(aEnd).getTime();
  const bs = new Date(bStart).getTime();
  const be = new Date(bEnd).getTime();
  return as < be && bs < ae;
}
