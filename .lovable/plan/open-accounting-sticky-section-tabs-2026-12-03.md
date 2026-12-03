# Open Accounting: sticky section tabs

## Goal
When scrolling down on Open Accounting, the tab row (Books, Pod, Event points, Expenses) stays pinned at the top of the screen so you can switch sections anytime.

## What changes
- The tab row sticks to the top while scrolling, with a soft cream background (slightly blurred) and a thin bottom line, so content scrolling underneath stays readable.
- On desktop it sits directly below the main top menu (which is already sticky), never hidden behind it.
- On mobile it sticks to the very top of the screen.
- Switching tabs while scrolled down jumps back to the top of the section.
- Nothing else changes: same tabs, same admin-only rules, same content.

## Technical details
- File: `src/routes/open-accounting.tsx` only.
- Wrap the tablist in `sticky z-20 bg-background/95 backdrop-blur border-b` with negative horizontal margin + padding so the background spans the container.
- Desktop offset: the AppShell header height varies (it wraps), so measure it once with a ResizeObserver on `header` and apply it as `top` (falls back to `top-0` on mobile where that header is hidden). Set z-index below the header (z-30).
- On tab click, scroll so the tab row is at its sticky position if the page is scrolled past it.
- Verify in browser at desktop and mobile widths by scrolling and checking the tabs stay visible.
