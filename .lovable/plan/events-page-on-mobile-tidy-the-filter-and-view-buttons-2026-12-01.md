# Events page on mobile: tidy the filter and view buttons

On phones the four filters sit in one cramped row, so "Any format" shows as "Any" and the dates show as "mm" — words are cut off.

## Changes (mobile only, desktop unchanged)
- Filters become a neat 2×2 grid: "All types" and "Any format" on the first row, the two dates on the second. Each button is the same width so the full text fits.
- Small "From" / "To" labels on the date buttons, so it's clear what they are.
- Slightly smaller text and height (40px) on filters, so they look lighter.
- "Propose an event" stays full width, a bit less tall.
- "List" / "Calendar" switch becomes a compact two-part toggle of matching size.
- "Clear filters" sits on its own line under the grid when shown.

## Technical details
- `src/routes/events.index.tsx` lines 89–144: filter wrapper `grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3`; `selectCls` gets `w-full min-w-0 text-sm h-10 sm:w-auto`; date inputs wrapped in labelled containers; Clear filters `col-span-2`.
- List/Calendar: `h-9 flex-1 sm:flex-none text-sm`.
- Verify in the browser at 360 and 390px: no cut-off text, no sideways scroll.
