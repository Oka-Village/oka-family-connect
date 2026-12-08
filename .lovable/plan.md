# Riverside Studio Integration + Post-Event Review Link — Full Plan (for Cursor)

## Goal
Virtual events default to one of 5 Oka Riverside studios, picked automatically by time. Hosts can choose a custom Zoom / Google Meet / other link instead. The email members already get after the event ends gets clearer wording and a "Leave a Review" button.

## Studio pool (data)
| Name | Guest link | Host link |
|---|---|---|
| Oka Studio 1 | https://riverside.com/studio/oka-studio-1/hzmn-rvgi | https://riverside.com/studio/oka-studio-1?t=1b5058cb44c5af32b4db |
| Oka Studio 2 | https://riverside.com/studio/oka-studio-2/azno-enjr | https://riverside.com/studio/oka-studio-2?t=7095ca2e25a52245cbe0 |
| Oka Studio 3 | https://riverside.com/studio/oka-studio-3/adeh-orie | https://riverside.com/studio/oka-studio-3?t=b8867c42b8fd12582c66 |
| Oka Studio 4 | https://riverside.com/studio/oka-studio-4/kmxy-ymbn | https://riverside.com/studio/oka-studio-4?t=92dbef0b162a4b1472e6 |
| Oka Studio 5 | https://riverside.com/studio/oka-studio-5/mbob-igmh | https://riverside.com/studio/oka-studio-5?t=2454c31627f8ac54609d |

Host links are private: only the host and staff ever see them. Attendees only get the guest link.

## Step 1 — Database (one forward migration)
1. Table `public.virtual_studios`: `id uuid pk`, `name text not null`, `guest_link text not null`, `host_link text not null`, `is_active bool default true`, `display_order int not null`, `created_at timestamptz default now()`.
   - `GRANT ALL TO service_role` only. Enable RLS. Staff (has_role admin/moderator) SELECT/UPDATE policy; no member/anon access.
   - Seed the 5 rows above.
2. Table `public.event_studio_bookings`: `id`, `event_id uuid unique` (references events, on delete cascade), `studio_id uuid` references virtual_studios, `starts_at timestamptz`, `ends_at timestamptz`, `created_at`.
   - Enable `btree_gist` and add an EXCLUDE constraint: `EXCLUDE USING gist (studio_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)`. This makes double-booking impossible even with two hosts saving at the same moment. Half-open range = 2–3pm and 3:00–4pm do not clash.
   - Service-role only grants + RLS on, no public policies.
3. `events` (or `event_locations`) column `meeting_platform text` with values `riverside | zoom | google_meet | other`, default null for legacy rows. Validate with a trigger, not CHECK if it depends on other data.
4. SECURITY DEFINER function `public.assign_event_studio(p_event_id uuid)`:
   - Reads the event's `starts_at`, `ends_at` (if null → starts_at + 2 hours).
   - Deletes any existing booking for that event (re-assign on edit).
   - Loops active studios by `display_order`, inserts a booking, catches `exclusion_violation`, tries next.
   - On success writes the studio's guest link into `event_locations.meeting_link` and returns studio id + name.
   - If all 5 are taken, raises `ALL_STUDIOS_BOOKED`.
   - Caller must be the event host or staff (check inside function). `REVOKE ALL FROM public, anon`; grant EXECUTE to authenticated.
5. `public.release_event_studio(p_event_id)`: deletes booking; called when host switches to a custom link, or event is cancelled/unpublished.

## Step 2 — Server function (`src/lib/event-studio.functions.ts`)
- `assignStudio({ eventId })` — createServerFn with auth middleware, calls the RPC with the caller's client, maps `ALL_STUDIOS_BOOKED` to a friendly error.
- `checkStudioAvailability({ startsAt, endsAt, excludeEventId? })` — returns whether any studio is free, so the form can warn before saving.
- `getHostStudioLink({ eventId })` — returns host link only if caller is host or staff.
- Keep this logic server-side; the form never sees the studio table.

## Step 3 — Event form (`src/components/oka/event-form.tsx`)
For virtual events, replace the single meeting link input with a choice:
- **Oka Riverside Studio (Recommended)** — default. Helper: "An Oka Riverside studio will be assigned to your gathering automatically."
- **Custom link (Zoom / Google Meet / other)** — shows URL input; platform detected from URL (zoom.us → zoom, meet.google.com → google_meet, else other).
Behavior:
- On date/time change with Riverside selected, call `checkStudioAvailability` and show a warning if all 5 are booked: "All Oka studios are booked at this time. Pick another time or use your own link."
- Save paths to cover: single create, repeating series (one booking PER occurrence), legacy three-session Pod form, and edit. After the event + location rows save, call `assignStudio` for each occurrence. If one fails, show which dates failed and let the host switch those to a custom link.
- Edit: if time changes → re-assign; if switched to custom → release booking.
- Do not touch status/ownership fields (existing edit rules).

## Step 4 — Event page
- Show the platform label near the join button: "Riverside", "Zoom", "Google Meet".
- Host/staff see an extra "Open host studio" button using `getHostStudioLink`.
- Keep the rule: external links take precedence over the built-in Daily room; call never opens automatically.
- No app-download / WhatsApp guidance (removed by request).

## Step 5 — Post-event review email (existing)
File: `src/server/event-points.server.ts`, function `reviewNotice`. The email already goes out after the event end and links to `/events/:eventId/review`. Change only the copy:
- Paragraph: "Please take a moment to confirm your attendance, rate the session, and leave a review."
- Button label: "Leave a Review" (href stays `/events/:eventId/review`).
- Works the same for Riverside, Zoom, Meet — audience logic is not platform-based; don't change it.
- Note: retries rebuild messages from plain text and may drop the button (known issue) — test both first send and retry.

## Step 6 — Tests
- Unit: platform detection from URL; overlap rule (2–3pm vs 3:00–4pm allowed, 2–3pm vs 2:30–3:30 blocked).
- DB: book 5 overlapping events → 6th gets `ALL_STUDIOS_BOOKED`; edit time re-assigns; switching to custom frees the studio.
- Browser: create virtual event with default Riverside → event page shows Riverside guest link; non-host cannot see host link.
- Email: trigger review job for an ended event → email shows new text + "Leave a Review" button.

## Security notes
- The Riverside API key posted in chat must NOT go in code or the repo. This plan does not need the Riverside API at all (links are static). If it's needed later, store it in Project Settings → Secrets as `RIVERSIDE_API_KEY`. Because it was shared in chat, consider rotating it in Riverside.
- Host links never sent to attendees, emails, or calendar invites.

## Build order
1. Migration + seed → 2. server functions → 3. form → 4. event page → 5. email copy → 6. tests.
