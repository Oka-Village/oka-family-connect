# Fix overlapping search icon on the Events tab

## Problem
In the Events tab search box, the magnifier icon sits on top of the words "Search events…".

## Fix
Move the text right so it starts after the icon, on both phone and desktop. Nothing else on the page changes. The Pods search box is already correct and stays as it is.

## Check
Open /events in the browser at desktop and phone widths and confirm the icon and the text no longer touch.

## Technical details
In `src/routes/events.index.tsx`, `EventSearchBox` adds `pl-9` to `selectCls`. But `selectCls` also has `sm:px-4`, which overrides the left padding from the sm breakpoint up, so the text slides under the icon. Use `pl-9 sm:pl-10` instead, the same way the date inputs override the padding with `sm:pl-4`.
