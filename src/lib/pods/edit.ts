import { z } from "zod";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { POD_ENCOUNTER_COUNT } from "./constants";

export function canEditPod(hostId: string, userId: string | null | undefined, isAdmin: boolean) {
  return Boolean(userId && (hostId === userId || isAdmin));
}

export const podEditSchema = z.object({
  podId: z.string().uuid(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(4000).nullable(),
  timezone: z.string().trim().min(1).max(80).refine((value) => {
    try { new Intl.DateTimeFormat("en", { timeZone: value }).format(); return true; }
    catch { return false; }
  }, "Choose a valid time zone."),
  meetUrl: z.string().url().refine((value) => /^https?:\/\//i.test(value), "Use an https meeting link.").nullable(),
  encounters: z.array(z.object({
    id: z.string().uuid(),
    topic: z.string().trim().min(1).max(80),
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true }).nullable(),
  }).refine((enc) => !enc.endsAt || Date.parse(enc.endsAt) > Date.parse(enc.startsAt), "End time must be after start time.")).length(POD_ENCOUNTER_COUNT),
}).refine((value) => new Set(value.encounters.map((enc) => enc.id)).size === POD_ENCOUNTER_COUNT, "Each encounter must be different.");

export function encounterTopic(title: string) {
  return title.replace(/^.*? · Encounter \d+: /, "");
}

export function podLocalTime(instant: string, timezone: string) {
  return formatInTimeZone(instant, timezone, "yyyy-MM-dd'T'HH:mm:ss");
}

export function podUtcTime(localTime: string, timezone: string) {
  const instant = fromZonedTime(localTime, timezone);
  if (!Number.isFinite(instant.getTime()) || podLocalTime(instant.toISOString(), timezone) !== (localTime.length === 16 ? `${localTime}:00` : localTime)) {
    throw new Error("Choose a valid encounter time in the pod's time zone.");
  }
  return instant.toISOString();
}