# Riverside Studio Integration Plan

## Goal
Virtual events automatically get a free Oka Riverside studio (one of 5) for their time slot. Hosts can choose their own Zoom / Google Meet link instead. After the event, the existing follow-up email carries a "Leave a Review" button.

## 1. Studio pool (backend)
- New admin-only table `virtual_studios`: name, guest_link, host_link, is_active, display_order.
- Seed the 5 studios: Oka Studio 1–5 with the guest and host links already shared (riverside.com/studio/oka-studio-N/...).
- Members never read this table directly; only server code assigns links.
- Host links stay private: visible only to the event host and staff.

## 2. Platform selector (create + edit event)
For virtual events in the event form:
- Option 1 (default): "Oka Riverside Studio (Recommended)" — "An Oka Riverside Studio will be automatically assigned to your gathering."
- Option 2: "Custom link (Zoom / Google Meet / Other)" with URL field.
Works on /events/new, repeating events, the Pod form and /events/:eventId/edit.

## 3. Conflict check + auto-assignment
- On save, server finds the first active studio with no overlapping event (overlap = start < other end AND end > other start; back-to-back is allowed).
- Every occurrence of a repeating series is checked separately.
- Guest link saved as the event's meeting link; studio id stored on the event location so later edits re-check and free the studio if time changes or a custom link is chosen.
- If all 5 are booked: host sees "All Oka studios are booked at this time — choose another time or add your own link." Nothing is saved half-way.
- External custom links keep priority over the built-in room (existing rule).

## 4. Post-event review email
- Add to the existing post-event email:
  - Text: "Please take a moment to confirm your attendance, rate the session, and leave a review."
  - Button: "Leave a Review" → /events/:eventId/review
- Works the same for Riverside, Zoom and Meet events.
- Make sure retried emails keep the button.

## 5. Riverside API key
- The fixed 5-studio pool does not need the API key.
- The key will NOT be put in code. If later needed (e.g. attendance from Riverside), it will be stored securely as a project secret `RIVERSIDE_API_KEY` via the secure form.
- Because the key was pasted in chat, rotate it in Riverside before saving the new one.

## Technical details
- Migration: `virtual_studios` (grants to service_role only, RLS on, staff read policy via has_role), `event_locations.studio_id uuid null`.
- Allocation in a server function (`src/server/studio-allocation.server.ts`) with a pure overlap helper + tests (`src/lib/studio-allocation.ts`).
- Allocation and location write happen in one database function to avoid two events grabbing the same studio at once (row lock on studios).
- Files: `src/components/oka/event-form.tsx`, event create/edit server functions, `src/server/event-mail.server.ts`, `src/lib/event-video.ts`.

## Verification
- Tests: overlap rules, back-to-back allowed, all-5-booked fallback.
- Create 6 overlapping test events → 5 get studios, 6th gets warning.
- Check email preview shows the review button.
