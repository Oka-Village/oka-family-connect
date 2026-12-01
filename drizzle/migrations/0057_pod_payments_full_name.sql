CREATE OR REPLACE FUNCTION public.open_accounting_pod_payments()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'paidAt', to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'amountCents', p.amount_cents,
      'currency', p.currency,
      'paymentType', 'Pod Payment',
      'podName', coalesce(nullif(trim(p.metadata ->> 'pod_title'), ''), pe_title.title, nullif(trim(p.metadata ->> 'stripe_product_name'), ''), 'Pod'),
      'firstName', nullif(split_part(trim(coalesce(pr.display_name, '')), ' ', 1), ''),
      'fullName', nullif(trim(coalesce(pr.display_name, '')), '')
    ) ORDER BY p.created_at DESC
  ), '[]'::jsonb)
  FROM (
    SELECT * FROM public.payments
    WHERE status = 'paid' AND purpose = 'pod'
      AND coalesce(metadata ->> 'test', 'false') <> 'true'
    ORDER BY created_at DESC LIMIT 200
  ) p
  LEFT JOIN public.profiles pr ON pr.id = p.user_id
  LEFT JOIN LATERAL (
    SELECT pods.title FROM public.pod_enrollments pe JOIN public.pods ON pods.id = pe.pod_id
    WHERE pe.payment_id = p.id LIMIT 1
  ) pe_title ON true;
$$;
REVOKE ALL ON FUNCTION public.open_accounting_pod_payments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_accounting_pod_payments() TO authenticated;