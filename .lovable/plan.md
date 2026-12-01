# Open Accounting Pod tab — check result and fix

## What I found
- The Pod tab shows up and opens correctly on the Open Accounting page. Every signed-in member can see it, not only admins.
- Real Pod payments in the live database: 2 paid ($175 on Nov 14, $83 on Dec 1, $258 total). One $175 refunded payment is left out, which is correct.
- The problem: the new migration `20261201120000_open_accounting_pod_and_paid_names.sql` was merged but never applied to the live database. Its two functions (`open_accounting_pod_payments`, `open_accounting_paid_member_names`) do not exist yet.
- Because of that, the tab falls back to the general ledger. The amounts are right, but every row shows the Pod as just "Pod" and the member as "Anonymous" instead of the real Pod name and first name.

## Plan
1. Apply the existing migration as it is: two read-only functions, open to signed-in members only, showing first names only. It changes no tables or data.
2. Check in the browser: Open Accounting → Pod shows 2 payments, $258 for this year, with real Pod names and first names. Books stays unchanged.
3. Publish so the live site picks it up.

## Technical details
- Both functions are SECURITY DEFINER, STABLE and return jsonb. Execute is revoked from anon and granted to authenticated.
- Pod rows filter on payments.status='paid', purpose='pod', and metadata.test<>'true'.
- No frontend code changes are needed.
