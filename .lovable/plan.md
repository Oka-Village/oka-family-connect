# Pod tab: full name + which Pod

## Goal
Open Accounting → Pod tab shows each payer's full name and the Pod they paid for.

## Current state (checked)
- Tab shows first name only ("Kemo") and Pod name from payment details or a linked enrollment, else "Pod".
- Both paid Pod payments (Kemo Moran, $175 Nov 14 and $83 Dec 1) have no Pod info and no enrollment, because they came through the generic Stripe link.

## Steps
1. Full name: change the Pod payments data function to return the member's full display name; the list shows it under "Member" (mobile and desktop), text "First names only" becomes "Member names".
2. Which Pod, new payments: keep the existing order (payment's pod title → linked enrollment) and add the Stripe product name as a fallback so it never just says "Pod".
3. Which Pod, the two existing payments: save the Pod name on those two payment records (value from the answer to the open question, otherwise the Stripe product name: "Oka Pod (one-time)" and "Lifetime Membership – Discounted after Pod").
4. Check in browser at /open-accounting?tab=pod (desktop + mobile).

## Technical details
- New migration: CREATE OR REPLACE public.open_accounting_pod_payments() adding 'fullName' (trim display_name) and podName fallback to metadata->>'stripe_product_name'. Grants unchanged (authenticated only).
- Data update on the two payments: metadata || {"pod_title": ...}.
- PodPaymentRow gets fullName; component renders fullName ?? firstName ?? "Anonymous".
- Note: Pod tab is visible to every signed-in member, so full names become visible to all members.
