-- Optional delivery override for Resend notifications; Auth login email stays unchanged.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notification_email text NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_notification_email_format;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_notification_email_format
  CHECK (
    notification_email IS NULL
    OR (
      char_length(btrim(notification_email)) > 0
      AND btrim(notification_email) ~ '^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$'
    )
  );

COMMENT ON COLUMN public.profiles.notification_email IS
  'Optional Resend delivery address; blank uses auth login email. Does not change Google/email login.';

-- Shabana: notifications to shabsyws@gmail.com; login remains yogawithshabana@gmail.com.
UPDATE public.profiles
SET notification_email = 'shabsyws@gmail.com'
WHERE id = '2838be8d-b411-47b2-8b72-a2ac348a14e2';
