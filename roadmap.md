# Roadmap

- [x] Convert post-trial/payment welcome slides to a dismissible Home popup; seven tests and build pass. Requester's signed-in desktop/740px/mobile checks verified Continue/Back, booking link, Explore, Skip, discovery navigation and persisted browser completion; no payments, emails or database test rows.

- [x] Show current-event reviews directly on event details to admins only with member names, ratings, comments and reported attendance; 37 tests pass, real temporary-admin review read/reload and desktop/mobile rendering verified, guest/member view hidden, build OK. No real-member emails sent; disposable test account and its cascading review/role records are automatically removed at turn end by the test-account lifecycle.

- [x] Fix only the eight selected security findings: verified event/home upload provenance (including existing admin-uploaded covers), private-original exclusion, public signing authorization, external preview redirects without server fetches, suspended event edits/status/account deletion, and caller-scoped trial lookup. All 69 focused tests plus nine existing financial tests pass; active-admin temporary event save/reload/unpublish/republish, guest share cover and guest event/home photos verified, fixtures removed, build OK and basic scan clear. Other findings and approved financial powers unchanged; no publishing or deep rescan.

- [x] Lock affiliate financial fields to admins and block manual self-earnings; preserve Admin Credit Adjustments and admin commission/pause controls. Live guard/predicate fixture tests and Fabia's real admin rate/pause save, restoration and self-earnings rejection verified; separate ordinary-member session declined.
- [x] Require participants to confirm their own attendance before it counts toward host earnings; host check-in remains separate. Eight database-function fixture tests and Fabia's real participant click/save/refresh verified with a removed temporary event; direct timestamp forgery rejected. All 17 focused tests pass, build OK; three scoped critical findings resolved, community-credit finding intentionally unchanged. New confirmation UI requires publishing; shared database rules already apply. No historical earnings rewritten.

- [x] Open Pod registration and payment by default (VITE_POD_REGISTRATION=closed stops new sign-ups) and fix the join route so /pods/$podId/join renders the join page instead of the Pod detail page; 38 Pods tests pass including a route-nesting guard, and Fabia's signed-in walk from the list through commitments to the Stripe step shows "Pay with Stripe" with no page errors. No real Stripe checkout was started and no seat was held.

- [x] Add host/admin Pod editing for details and three existing encounters using an atomic caller-scoped RPC; 43 focused tests and build pass. Fabia's signed-in edit, changed-name save and fresh reload verified, original name restored, and 390/718/1280px forms checked without overflow. Host/other-member access covered by tests and database authorization, not separate-account browser sessions. No publishing or member notifications.

- [x] Move Tasneem and Sakina's December 1 evening meditation RSVPs to the main occurrence only, correct the evening series time notes, and unpublish the duplicate without deleting history. Saved main count reconciled to nine going (91 available); both RSVP destinations verified. Public calendar shows one main link and no duplicate, and detail displays 6:10 PM IST. No other dates auto-RSVP'd, emails sent, or app publishing required.

- [x] Fix facilitator photos on Pod cards and details with caller-authorized signing and a shared initials fallback; 25 focused tests passed, real signed-in photos loaded on all three cards at desktop/mobile and on details, failed-image initials verified, no page errors and build OK. No access-policy changes or publishing.

- [x] Personalize staff campaign subjects as well as bodies, explain the firstName token, and provide a complete scrollable member picker with name/email search; eight focused tests passed, build OK, and Fabia's signed-in 226-member list, search, selection/removal and scrolling verified at 320/390/671/1280px with no page errors. No emails sent or publishing.

- [x] Restore Quote of the Day alongside Weekly Theme and put Daily Reminder below; retain existing custom-theme and yearly-plan sources. Four quote tests passed, build OK, and requesting-user Home verified at desktop/572px with loaded cards and no page errors; no publishing.

- [x] Enable empty-title clearing of existing themes with verified scoped deletion, retain blank-new validation, and reload saved content on every Edit click; three focused tests and build pass. Authenticated Admin flow is blocked because the requesting account redirects to Events without staff access; no permissions changed.

- [x] Restore the screenshot-style inline Month/Week/Day theme editor with period lookup, image upload and save/update, keeping live cards and existing authorization. Three related date tests and build pass; isolated signed-in desktop/mobile rendering and future-period loading verified. Real Admin save was not exercised because the requester session redirects to Events without staff access; no permissions changed.

- [x] Apply existing daily-theme SQL as 0041, verify live day/date constraints, and resolve merged theme-editor conflicts while preserving image resizing; three reminder tests passed. Historical 0038 Pods skip left untouched.

- [x] Apply the existing daily reminders SQL byte-for-byte as 0040_daily_reminders; verified 365 unique days, today's saved reminder, three date tests, signed-in Home reminder/weekly theme with no page errors, and build OK. Historical migration mismatches were not repaired; the tool reports older 0038_pods skipped, while the later Pods migration remains untouched.

- [x] Activate approved automatic welcome emails by default and remove the Admin Members test card; 13 focused tests passed including default sending and deduplication, build OK, and Fabia's signed-in Members page has no test card or page errors. No new real signup/inbox delivery exercised; live activation requires publishing.

- [x] Build Liran's personalized welcome email with verified webinar/events/Pods links, Liran sender and reply-to, atomic one-per-member delivery records hidden from the bell, and an admin-only real test; automatic member sends stay disabled until approval. No migration. All three links returned 200, the email rendered without overflow, Fabia's real admin test to Liran succeeded with no page errors, all 419 tests and typecheck passed, and build OK. Liran's inbox itself was not opened.

- [x] Give admins and moderators a read-only member list plus a complete CSV export: contact details, joined date, trial expiry, verified paid date/status and paid pod enrollment; all mutations remain admin-only, every table paginates and no migration was needed. All 395 tests and typecheck passed; Fabia's real 221-member/nine-column CSV and joined dates verified with no page errors. A separate moderator account flow was not exercised because test-account creation was declined.

- [x] Compress new photo uploads and optimize 136 existing referenced photos (243.8 MB → 19.8 MB) with hash-verified private originals retained; three non-beneficial conversions skipped, no failures or authorization changes. Signed-in profile/events/skills/houses and guest/mobile image rendering verified; browser upload 1.82 MB → 238 KB, 363 tests passed, build OK. New-upload changes require publishing; existing browser image caches may need refresh.

- [x] Fix copied event invitations and direct event metadata to use the actual cover; real member clipboard, guest preview image and direct event metadata verified. Live sharing requires publishing; external chat-app rendering not exercised.

- [x] Prepare automatic seven-day and 24-hour RSVP emails with managed 30-minute schedule and no dashboard controls or migration; authentication/body validation and real callback verified. Focused timing, timezone, deduplication and retry tests passed. No currently eligible real RSVPs, so actual recipient delivery was not exercised; production schedule requires publishing the new route. Bounded batches catch up on later runs under heavy volume.

- [x] Make event list, calendar days and published details public through a published-only safe catalog; guest image access limited to published covers/host photos, with no anonymous profile/table grants and unchanged RSVP/location authorization.
- [x] Verify guest list/detail/day browsing and sign-in prompt at desktop/390px; 93 focused tests pass, anonymous profile/location reads empty and RSVP rejected. Fabia's real RSVP, refresh and cancellation verified with a removed temporary event; build OK, no publishing. New Google/email signup not exercised.

- [x] Add approved-unpublished events, owner republishing and admin member/all-status filtering; migration 0033 applied. 22 tests passed; Fabia's real admin member filter, unpublish, date edit, republish and refresh verified with a removed temporary event; 390px loaded filters/cards have no overflow. Non-staff owner permissions covered by focused tests, not a separate signed-in account. No publishing or real event changes.

- [x] Separate public YouTube videos from private event joining details; additive migration and published-only preview RPC applied, legacy YouTube backfill included, and shared player placed below About on details and invitation pages. Private meeting permissions unchanged.
- [x] Verify video creation/edit/removal persistence, signed-out player loading and desktop/390px layout with temporary real events; 30 tests passed, build OK, temporary events/photos removed. No publishing.

- [x] Pause started trials until the December 1, 2026 launch, count seven days from launch or later onboarding, and enforce the same rule in app and database access; launch/date boundaries and live pre-launch database access verified.
- [x] Add admin-only trial extensions, custom end dates, trial ending/reset, and revocable complimentary lifetime access; 121 focused access tests passed and every action verified in Fabia's real admin page on desktop/mobile, with original account values restored. Full suite: 239 passed; four unchanged notification server-function harness tests fail independently.

- [x] Phase 1: confirmed RSVP card, Google/Outlook links and Apple/Other ICS downloads; 22 tests passed, Fabia's real RSVP cancellation/rejoin and refresh persistence verified, both downloads checked, desktop/390px menu checked and build OK. Exports cover the RSVP'd occurrence only (repeats are separate event rows). No migration, emails, email-sent claim or publishing. Existing decorative footer stain causes mobile document overflow outside the changed card; left untouched.

- [x] Keep a member's own event RSVP visible after refresh before payment; live owner/host read exception confirmed, 45 related tests passed, and Fabia's saved going state plus Cancel my spot survived refresh at desktop/390px with no errors. A separate non-staff trial account was not used.

- [x] Enable facilitator editing before and after approval, preserve status and staff moderation; 29 tests passed. Pending/published saves persisted after refresh and approved changes appeared on the calendar using temporary events in Fabia's staff account; desktop/390px checked without overflow or runtime errors, temporary events removed. Non-staff gates covered by tests, not a separate account; no publishing.

- [x] Display host-primary and viewer-local event times on event cards, details, public invitations and profile lists; 23 focused tests passed, real public and Fabia's signed-in shared-event pages checked at desktop/390px with no overflow or runtime errors, and schedule local times confirmed; no publishing.

- [x] Automatically prepare member-attributed event links and a staff-only host-attributed copy option; preserve existing referrals and pod RSVP behavior.
- [x] Test attribution, paused-account handling and authenticated copy flows on desktop/mobile; 22 tests passed and Fabia's personal versus Liran's host links copied correctly and persisted after refresh. Sharing section fits 390px; pre-existing toast briefly extends the page. No publishing; ordinary-member UI and first-ever activation verified by focused tests, not a separate real account.

- [x] Add confirmed creator-only skill/home deletion on detail and edit pages; nine ownership/deletion tests passed, cancellation and persisted removal verified with temporary listings in the requesting account on desktop/mobile, all temporary rows removed; no publishing. Ordinary-member session not separately exercised.

- [x] Surface "Complete your profile and earn 3 credits" as a mobile-only banner under the mobile header linking to My Profile; verified at 390px and hidden at 768px and up, with desktop pill unchanged and no database changes or publishing.
- [x] Add header notifications, member updates page, and profile preferences with missing-table fallbacks; eight focused tests and signed-in desktop/mobile empty states verified without database changes, emails, or publishing.

- [x] Use production event share URLs and expose Invite in mobile tabs/footer; seven link tests passed, displayed/copied links matched, and Daniel's Home and affiliate pages captured at 390px without publishing.

- [x] Free Google signup to onboarding; require every member's photo, with an authorized onboarding-only root boundary exception.
- [x] Add dismissible Support Oka choices with existing checkouts and one-time trial recording, leaving other access rules and direct membership visits unchanged.
- [x] Verify 89 focused tests, signed-out landing and direct membership preview, nullable trial column and unchanged protected files; no publish or checkout created.
- [ ] Verify authenticated signup through photo upload, post-onboarding modal and persisted trial read-back; blocked by no available requesting-user session (self session mint failed). Local-only isolated screen harness did not complete, so modal visual verification remains unconfirmed.

- [x] Restore shared signup default to full and align client launch access with verified payment; 76 tests and real full-member Home/welcome plus signed-out membership verified; all 25 profiles and Kyle's membership untouched.
- [x] Require verified payment from existing and new non-staff members in preview UI; 77 tests and simulated existing unpaid full-member redirect verified; real admin access preserved, no profile/payment changes.
- [ ] Synchronize existing-member paid-access enforcement in shared database with the new live payment UI; deferred because tightening shared policies now would lock the old live app out before publishing.
- [x] Initialize only future new-flow signups as limited using a server-issued pre-Google marker; 80 tests passed, real existing-account no-op verified; new-account end-to-end not tested because no test accounts authorized.
- [x] Walk both checkouts signed in without paying; both show Oka and correct USD base amounts. Monthly success/cancel URLs verified; founding Payment Link uses hosted confirmation, not an Oka return.

- [x] Consolidate membership Stripe on Oka: saved key verified, monthly price created directly, app price updated and founding Payment Link read access confirmed; no setup endpoint or file created, no checkout or publishing.

- [x] Harden signed-out and unpaid-member entry checks; preserve grandfathered members; 75 tests passed, real full-member directory and simulated unpaid redirection verified without payments.

- [x] Add membership choices and verified paid-membership storage with monthly Stripe price.
- [x] Gate unpaid limited accounts globally, preserve invite attribution and send paid limited members to onboarding.
- [x] Verify access rules and preview without creating checkout sessions or making payments (57 tests; real full member; simulated unpaid limited account).
- [x] Align founding verification key with the Oka Payment Link account; direct read confirmed.
- [ ] Configure founding Payment Link session-id return destination; read confirmed hosted confirmation (no Oka redirect); changing the live link setting was not authorized in the no-charge walk.

- [x] Add grandfathered member status and automatic December 1 full-access rule.
- [x] Gate limited-member browsing without changing payments or onboarding UI.
- [x] Tighten profiles/themes and flagged file reads; verify full-member Home/Members and access rules (limited UI tested with simulated responses, not a real limited account).
- [x] Show the /welcome "Your place in the family is kept" card to limited members only; verify full member and simulated paid limited member.

- [x] Add Home spaces, decks, appreciation letters and Home-first navigation.
- [x] Rename user-facing Directory copy to Members while preserving `/directory`.
- [x] Verify Home changes in preview; prior verification limits are recorded in chat.
- [x] Add three skippable Oka introduction screens before the prototype chat, with session-only progress and replay.
- [x] Verify introduction navigation, refresh, skip and restart at 390px and desktop; preview reports no errors.
- [x] Apply Daniel's facilitator-only application and draft-term updates, preserving direct-link-only noindex.
- [x] Verify facilitator draft validation, persistence and desktop/mobile flow without sending data.
- [x] Add direct admin editing on skills, members, events and houses while preserving existing permissions.
- [x] Verify direct edit saves in preview and permission-gate tests; restore all original test values.
- [x] Reorder Home: events, featured skills/homes/members, themes, then the postcards at the bottom.
- [x] Remove the large "Home" headline from the Home page header.

- [x] Founding member page ($250 lifetime, Stripe)
- [x] Stop shared event links from auto-opening the video call: members land on the event page and join only by clicking; external meeting links shown first; 21 focused tests passed and real signed-in shared-link click verified (no call opened, Join room button present, explicit click opens the room).

## Event Points automation
- [x] "Leave a review" button on ended events
- [x] Review emails only for events ending after 2026-12-01 09:30 UTC
- [ ] Create daily `event-points` schedule — waits on Publish (live site must have the cutoff first)

- [x] Add shared Pod/Pod-session fallback artwork and required creation cover upload with shared client/server validation; 45 tests and build pass. Signed-in missing-photo rejection, crop/upload, saved cover on Pod and three encounters, and Pod-card readback verified; desktop/mobile fallback cards checked. All temporary Pods/events/photos removed and verified; no migration or publishing. Existing Events view excludes Pod sessions, so its fallback was not exercised there.

- [x] Label event-page host time and include recipient plus host timezone-labelled times in RSVP, reminder and reschedule emails; 33 focused tests pass, the public evening Rewire Your Brain session shows 2:40 PM Jerusalem plus 6:10 PM labelled host time with no detail-page errors, and build/typecheck is OK. No real email was sent.
