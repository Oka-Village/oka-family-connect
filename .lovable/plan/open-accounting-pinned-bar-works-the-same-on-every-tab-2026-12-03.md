# Open Accounting: pinned bar works the same on every tab

## Problem (confirmed in code)
On Event points, the month buttons are placed inside the main pinned bar, so tabs + months stay together at the top. On Books and Pod, the range buttons (Today / This Month / This Quarter / This Year / years) have their own separate pinned row fixed at the very top of the screen. When you scroll, that row lands in the same spot as the section tabs and covers them, so the top bar looks broken. Expenses has no filter row, only the tabs.

## Fix
- Books and Pod: show the range buttons inside the same shared pinned bar as Event points (a light row under the tabs), instead of their own separate pinned row.
- At the top of the page the range buttons look the same as now; only the scrolled state changes.
- Picking a range while scrolled down jumps back to the top of that tab's content, like Event points.
- Expenses keeps just the pinned tabs.

## Technical details
- `open-accounting-books.tsx` and `open-accounting-pod.tsx`: remove `sticky top-0 lg:top-19` wrappers; render the range group via `createPortal` into `#oa-sticky-extra` (same pattern as `open-accounting-event-points.tsx`), with scroll-to-anchor using `--oa-sticky-offset` on select.
- Consider a small shared helper/component for the portal + scroll logic so all three tabs behave identically.
- Check desktop and mobile in the browser on Books, Pod, Event points and Expenses while scrolled.
