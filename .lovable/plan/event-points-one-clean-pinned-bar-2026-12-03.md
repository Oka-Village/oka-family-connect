# Event points: one clean pinned bar

## Problem
Two separate pinned rows stack up while scrolling. Each has its own background and border, the month row keeps its card edges and the "Updated…" line, and big pills appear twice. Together they look heavy and cluttered.

## Fix
Turn them into a single pinned bar that changes when you scroll:

```text
At top of page (unchanged look)        While scrolled (one compact bar)
[Books][Pod][Event points][Expenses]   [Books][Pod][Event points][Expenses]
┌ Event points card ───────────┐        Dec 2026 · Provisional  Nov  Oct  Sep ›
│ title, text                  │        ─────────────────────────────────────
│ [Dec 2026] [Nov] [Oct] ...   │
│ Updated … · Rules v1         │
└──────────────────────────────┘
```

- While scrolled, the tabs and months share one cream background with one thin line underneath. No card edges and no double borders.
- The month buttons in the pinned bar are smaller and lighter, so the tabs stay the main control.
- The "Updated … · Rules v1" line stays in the card and is not pinned.
- On mobile the months still swipe sideways, with a soft fade at the edge to show there is more.
- At the top of the page, everything looks like it did before any pinning.

## Technical details
- Return the month row and "Updated" line to the card (as before).
- Add a compact month strip inside the route's sticky tab container, rendered only on the Event points tab and only when the card's month row has scrolled out of view (IntersectionObserver on the card row with rootMargin set to the sticky offset).
- Share selected month state: lift `monthId` and options via a small context or prop from `OpenAccountingEventPoints` into a portal target (`#oa-sticky-extra`) inside the tab bar, so there's one source of truth.
- Compact pills: `h-7 px-3 text-xs`, the same tokens; right-edge fade via a mask gradient.
- Remove the `--oa-sticky-offset` sticky wrapper from the event-points component.
- Files: `src/routes/open-accounting.tsx`, `src/components/oka/open-accounting-event-points.tsx`.
