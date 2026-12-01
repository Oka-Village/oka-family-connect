-- Open Accounting: Pod payment rows (first names only) and currently paid
-- subscriber first names. Companion RPCs keep open_accounting_raw unchanged.

CREATE OR REPLACE FUNCTION public.open_accounting_pod_payments()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'paidAt', to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'amountCents', p.amount_cents,
      'currency', p.currency,
      'paymentType', 'Pod Payment',
      'podName', coalesce(nullif(trim(p.metadata ->> 'pod_title'), ''), pe_title.title, 'Pod'),
      'firstName', nullif(split_part(trim(coalesce(pr.display_name, '')), ' ', 1), '')
    )
    ORDER BY p.created_at DESC
  ), '[]'::jsonb)
  FROM (
    SELECT *
    FROM public.payments
    WHERE status = 'paid'
      AND purpose = 'pod'
      AND coalesce(metadata ->> 'test', 'false') <> 'true'
    ORDER BY created_at DESC
    LIMIT 200
  ) p
  LEFT JOIN public.profiles pr ON pr.id = p.user_id
  LEFT JOIN LATERAL (
    SELECT pods.title
    FROM public.pod_enrollments pe
    JOIN public.pods ON pods.id = pe.pod_id
    WHERE pe.payment_id = p.id
    LIMIT 1
  ) pe_title ON true;
$$;

CREATE OR REPLACE FUNCTION public.open_accounting_paid_member_names()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'firstName', split_part(trim(coalesce(pr.display_name, '')), ' ', 1)
    )
    ORDER BY lower(split_part(trim(coalesce(pr.display_name, '')), ' ', 1))
  ), '[]'::jsonb)
  FROM public.memberships m
  JOIN public.profiles pr ON pr.id = m.user_id
  WHERE m.active = true
    AND (
      m.kind = 'founding'
      OR (
        m.kind = 'monthly'
        AND m.current_period_end IS NOT NULL
        AND m.current_period_end > now()
      )
    )
    AND nullif(trim(pr.display_name), '') IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.open_accounting_pod_payments() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.open_accounting_paid_member_names() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_accounting_pod_payments() TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_accounting_paid_member_names() TO authenticated;
