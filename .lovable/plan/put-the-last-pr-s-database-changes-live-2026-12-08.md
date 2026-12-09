# Put the last PR's database changes live

## What changes
- Riverside studios go live: the 5 Oka studios, studio bookings that cannot overlap, and automatic studio assignment from the event form.
- The PR's Event Points rule changes are checked against the live database, and only the ones not yet live are applied.

## Steps
1. Compare the active Event Points database functions with the PR's five files (participant attendance earnings, confirmation guards, 48-hour review window, reviews without check-in, monthly payouts). Apply only what differs, in the files' order.
2. Apply the Riverside studio change (`20261208121600_riverside_virtual_studios.sql`) as a new tracked migration.
3. Check that both studio tables exist, the 5 studios are there, and the assign/release functions work.
4. Regenerate the types, fix any build errors, and run the event-studio tests.
5. Create a test event and check that a studio gets assigned.

## Technical details
- The PR put these files in `supabase/migrations`, which this project does not run, so they are re-submitted through the tracked Drizzle migration flow. The original files stay in place as reference.
- The quarterly payout file is skipped because the monthly-payout file reverses it, so the end result is monthly.
- Host links stay readable only by staff, as the PR's SQL defines.
