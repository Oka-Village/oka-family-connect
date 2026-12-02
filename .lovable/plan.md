# Open Accounting Event tab: search by event name and creator

## What changes
Above the event list in Open Accounting → Event, two filters:
- **Event name**: a text search box. Typing narrows the list (ignores upper/lower case and accents, matches several words).
- **Creator**: a dropdown listing every creator (host) who has events in the selected month, sorted A–Z, with "All creators" as the default.

Both work together (e.g. "rewire" + "Shabana Safdari"). If nothing matches, the list shows "No events match" with a "Clear filters" link. If the selected event gets filtered out, the first matching event is shown in the details panel. Changing the month resets the filters. On phones the two filters stack.

Points, totals and statements stay the same. The filters only change which events show in the list.

## Technical details
- `src/components/oka/open-accounting-event-points.tsx`, `EventBrowser`: local `query` and `creator` state; creator options = unique `hostName` from `events`; filter with the existing `src/lib/search-match.ts` helper; parent `selectedEvent` falls back to the first filtered event.
- Text input with search icon (`pl-10`) + shadcn Select; grid `sm:grid-cols-2`.
- Browser check as admin is not possible with current accounts; verify via build + a small test of the filter helper if extracted.
