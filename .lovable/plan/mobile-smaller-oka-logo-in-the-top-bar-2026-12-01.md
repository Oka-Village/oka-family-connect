# Mobile: smaller Oka logo in the top bar

On phones the Oka logo in the top bar is too big next to the Invite button, bell and profile photo.

## Change
- Mobile top bar only: logo height 32px → 22px (width scales with it, no stretching).
- Desktop logo unchanged.

## Technical details
- `src/components/oka/app-shell.tsx` line 251: `<Wordmark className="text-2xl" />` → `<Wordmark className="h-[22px]" />` (the logo is an image sized by height; `text-2xl` has no effect).
- Check in the browser at 390px width that the logo, Invite button, bell and avatar sit on one line without touching.
