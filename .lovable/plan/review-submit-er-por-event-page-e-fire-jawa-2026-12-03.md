# Review submit-er por event page-e fire jawa

## Ki hobe
Event-er review form submit korle "Thanks — your review is saved." message dekhabe, tarpor shathe shathe oi event-er page-e (`/events/<eventId>`) niye jabe. Submit fail korle ager motoi review page-e theke error dekhabe.

## Technical details
- File: `src/routes/events.$eventId_.review.tsx`
- `useNavigate()` add kore `save` mutation-er `onSuccess`-e toast + invalidate-er por `navigate({ to: "/events/$eventId", params: { eventId } })`.
- Event detail query-o invalidate kora hobe jate updated data dekhay.
- Database/scoring logic-e kono change nei.
