SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE INDEX IF NOT EXISTS idx_favorites_user_created
ON public.favorites (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_houses_featured_directory
ON public.houses (status, featured DESC, created_at DESC, id DESC)
WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_event_link_visits_event_id
ON public.event_link_visits (event_id);

CREATE INDEX IF NOT EXISTS idx_pod_enrollments_user_id
ON public.pod_enrollments (user_id);

CREATE INDEX IF NOT EXISTS idx_pod_enrollments_payment_id
ON public.pod_enrollments (payment_id);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_event_id
ON public.notification_deliveries (event_id);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_recipient_user_id
ON public.notification_deliveries (recipient_user_id);

CREATE INDEX IF NOT EXISTS idx_pods_created_by
ON public.pods (created_by);

CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_member_id
ON public.newsletter_subscribers (member_id);

CREATE INDEX IF NOT EXISTS idx_company_expenses_created_by
ON public.company_expenses (created_by);