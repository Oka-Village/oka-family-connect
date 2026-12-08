CREATE OR REPLACE FUNCTION public.schedule_member_payouts(p_for date DEFAULT CURRENT_DATE)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_scheduled date;
  v_count integer := 0;
  r record;
  v_approved integer;
  v_credits integer;
  v_advances integer;
  v_deductions integer;
  v_paid integer;
  v_net integer;
  v_scope uuid := auth.uid();
BEGIN
  IF extract(day from p_for) <= 20 THEN
    v_scheduled := date_trunc('month', p_for)::date + 19;
  ELSE
    v_scheduled := (date_trunc('month', p_for) + interval '1 month')::date + 19;
  END IF;

  FOR r IN
    SELECT DISTINCT user_id FROM public.member_earnings_ledger
    WHERE v_scope IS NULL OR user_id = v_scope
  LOOP
    -- Referral earnings pay monthly; contribution earnings pay only once their
    -- calendar quarter has closed (20th of the month after the quarter).
    SELECT
      coalesce(sum(amount_cents) FILTER (
        WHERE status = 'approved' AND (
          kind = 'referral'
          OR (kind = 'contribution'
              AND period_month ~ '^\d{4}-\d{2}$'
              AND (date_trunc('quarter', (period_month || '-01')::date) + interval '3 months')::date + 19 <= v_scheduled)
        )
      ), 0),
      coalesce(sum(amount_cents) FILTER (WHERE kind = 'credit'), 0),
      coalesce(sum(amount_cents) FILTER (WHERE kind = 'advance'), 0),
      coalesce(sum(amount_cents) FILTER (WHERE kind = 'deduction'), 0)
    INTO v_approved, v_credits, v_advances, v_deductions
    FROM public.member_earnings_ledger
    WHERE user_id = r.user_id;

    SELECT coalesce(sum(amount_cents), 0) INTO v_paid
    FROM public.member_payouts
    WHERE user_id = r.user_id AND status IN ('scheduled','processing','paid');

    v_net := v_approved + v_credits - v_advances - v_deductions - v_paid;
    IF v_net <= 0 THEN
      CONTINUE;
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.member_payouts
      WHERE user_id = r.user_id AND scheduled_for = v_scheduled
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.member_payouts (user_id, amount_cents, status, scheduled_for, payout_method)
    VALUES (r.user_id, v_net, 'scheduled', v_scheduled, 'bank_transfer');
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$;