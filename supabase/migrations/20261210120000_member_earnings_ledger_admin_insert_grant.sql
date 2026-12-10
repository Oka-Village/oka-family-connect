-- Allow authenticated admins to insert manual advance/deduction/credit rows.
-- RLS policy member_earnings_ledger_insert_admin_manual remains the authorization boundary.

GRANT INSERT ON public.member_earnings_ledger TO authenticated;
