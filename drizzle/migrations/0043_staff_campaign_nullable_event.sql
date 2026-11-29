-- Staff campaigns (All / Selected Members) are not tied to an event.
ALTER TABLE public.notification_deliveries
  ALTER COLUMN event_id DROP NOT NULL;

-- Postgres treats NULLs as distinct in the existing unique constraint, so
-- staff rows (event_id IS NULL) need their own uniqueness for dedupe.
CREATE UNIQUE INDEX IF NOT EXISTS notification_deliveries_staff_unique
  ON public.notification_deliveries (template_key, channel, recipient_key, schedule_key)
  WHERE event_id IS NULL;
