# Events ar Pods tab-e search bar

## Goal
Events tab ar Pods tab-e ekta search bar thakbe. Kichu likhlei list shathe shathe chhoto hoye shudhu milano event / pod dekhabe.

## Events tab
- Filter-er sari-r shurute (All types-er age) ekta gol "Search events…" box, search icon soho.
- Event-er naam, description, host-er naam ar shohor/location-er naam diye khuja jabe (boro-choto okkhor faraq nei).
- List ar Calendar dui view-tei kaj korbe. "Show past events" khulle purono event-eo khujbe.
- Search lekha URL-e thakbe (?q=...), tai link share korle ba reload korleo search thakbe. Clear button-e search-o muche jabe.
- Kono match na thakle: "No events match "…"" ar ekta "Clear search" button.

## Pods tab
- Pod list-er upore ekoi design-er "Search pods…" box.
- Pod-er naam, description ar host-er naam diye khuja jabe.
- Match na thakle "No pods match "…"".

## Ja bodlabe na
Event/pod ke dekhte pabe, RSVP, enrollment, filter-er niyom — kichui bodlabe na. Shudhu already load hoye thaka list-take screen-e chhakni kora hobe.

## Technical details
- `src/routes/events.index.tsx`: searchSchema-e `q: z.string().max(100).optional()`; debounced (~250ms) input → `set({ q })`; ListView/CalendarView-e client-side `matchesQuery(event, q)` filter, featured/coming-soon/buckets filter-er pore hishab.
- Notun browser-safe helper `src/lib/search-match.ts` (normalize, accent-insensitive, sob shobdo milte hobe) + chhoto test.
- `src/components/oka/pods/pods-list-page.tsx`: local state input, `pods` array filter.
- Mobile-e search box full width, desktop-e filter-er pashe.
- Browser-e check: Events-e ekta event-er naam likhe shudhu seta dekhay kina, Pods-e "One World" likhe pod dekhay kina.
