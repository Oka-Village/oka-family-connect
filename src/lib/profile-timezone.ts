import { supabase } from "@/integrations/supabase/client";
import { validZone } from "@/lib/event-time";

/** Browser IANA zone, or null when the runtime cannot resolve one. */
export function deviceTimezone(): string | null {
  try {
    return validZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return null;
  }
}

/**
 * Persist the device timezone onto the caller's profile when it differs.
 * Returns the device zone (even if the write is skipped or fails) so RSVP
 * confirmation can pass it as a same-request email override.
 */
export async function syncProfileTimezone(input: {
  userId: string;
  stored?: string | null;
}): Promise<string | null> {
  const zone = deviceTimezone();
  if (!zone) return null;
  if (input.stored === zone) return zone;
  try {
    await supabase.from("profiles").update({ timezone: zone }).eq("id", input.userId);
  } catch {
    // Keep returning the device zone so confirmation email can still show "your time".
  }
  return zone;
}
