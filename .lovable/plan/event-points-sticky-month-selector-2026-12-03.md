# Event points: sticky month selector

## Goal
On the Event points tab, the month buttons (December 2026 · Provisional, November 2026, …) also stay pinned while scrolling, right under the section tabs, so you can switch months from anywhere on the page.

## What changes
- While you scroll down, the month row stays visible just below the Books / Pod / Event points / Expenses tabs, on the same soft cream background.
- It still scrolls sideways when there are more months than fit (mobile).
- Picking a month while scrolled down takes you back to the top of the Event points content.
- At the top of the page it looks the same as now: inside the "Event points & facilitator earnings" card.
- Other tabs are unchanged.

## Technical details
- Today the month row sits inside a short card, so plain `sticky` would stop at the card's bottom. Move the month row out of that card into its own sticky bar placed directly after the card (still visually attached at rest), spanning the panel.
- Offset: `top = appHeaderHeight + tabsHeight`. Expose the measured offset from `src/routes/open-accounting.tsx` via a CSS variable (`--oa-sticky-offset`) on the page wrapper, updated by the existing ResizeObserver also observing the tab row.
- Files: `src/routes/open-accounting.tsx`, `src/components/oka/open-accounting-event-points.tsx`.
- Verify by build log; browser check of admin tab may be unavailable with test account.
