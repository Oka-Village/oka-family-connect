/** Browser-safe helpers for optional profiles.notification_email overrides. */

const EMAIL_RE = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/;

/** Trim; blank → null. Does not validate format. */
export function normalizeNotificationEmail(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

/** True when the value is a usable single email address. */
export function isValidNotificationEmail(raw: string | null | undefined): boolean {
  const value = normalizeNotificationEmail(raw);
  return value !== null && EMAIL_RE.test(value);
}

/**
 * Prefer a valid notification override; otherwise null (caller falls back to Auth email).
 * Invalid non-empty overrides are ignored so delivery still reaches the login address.
 */
export function preferNotificationEmail(override: string | null | undefined): string | null {
  const value = normalizeNotificationEmail(override);
  if (!value) return null;
  return EMAIL_RE.test(value) ? value : null;
}
