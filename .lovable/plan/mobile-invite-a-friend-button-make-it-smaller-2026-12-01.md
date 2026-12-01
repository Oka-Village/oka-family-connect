# Mobile "Invite a friend" button: make it smaller

The screenshot shows the button still looks big on mobile and crowds the Oka logo and the bell.

## Changes
- Mobile header (home page and other pages): button height 28px → 24px, text 11px → 10px, padding tighter (px-2), gap between kaomoji and text smaller.
- Kaomoji `(´◡`)っ✿` shown at slightly smaller size so it matches the text.
- Full wording "Invite a friend" stays — nothing cut.
- Small extra space between logo, button and bell so they don't touch.
- Desktop button unchanged.

## Technical details
- `src/components/oka/home-mobile-header.tsx` lines 55, 65 and `src/components/oka/app-shell.tsx` line 253: className → `h-6 gap-1 px-2 text-[10px] leading-none`.
- `invite-friend.tsx`: kaomoji span gets `text-[0.9em]`; base Button `min-h`/padding overridden via className only for mobile.
- Verify in browser at 360, 390 and 430px widths: full label visible, no overlap with logo or bell.
- Note: the live site only updates after publishing — check the preview first.
