CREATE OR REPLACE FUNCTION public.affiliates_financial_fields_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN
    RETURN NEW;
  END IF;
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.invite_code IS DISTINCT FROM OLD.invite_code
     OR NEW.commission_pct IS DISTINCT FROM OLD.commission_pct
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only administrators may change affiliate financial settings' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.affiliates_financial_fields_guard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.affiliates_financial_fields_guard() TO service_role;
CREATE TRIGGER affiliates_guard_financial_fields
BEFORE UPDATE ON public.affiliates
FOR EACH ROW EXECUTE FUNCTION public.affiliates_financial_fields_guard();

ALTER POLICY member_earnings_ledger_insert_admin_manual
ON public.member_earnings_ledger
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  AND user_id <> (SELECT auth.uid())
  AND kind IN ('advance', 'deduction', 'credit')
);
