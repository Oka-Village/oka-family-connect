ALTER TABLE public.notification_deliveries
  ALTER COLUMN event_id DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS notification_deliveries_staff_unique
  ON public.notification_deliveries (template_key, channel, recipient_key, schedule_key)
  WHERE event_id IS NULL;