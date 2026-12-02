# Loading image: smooth circular motion

Liran wants the "Gathering the family…" loading image to move in a circle instead of only fading.

## What changes
- The family illustration on the loading screen glides in a small, smooth circle (about 8px radius, one loop every ~3 seconds), staying upright the whole time so the people never turn upside down.
- The soft fade (pulse) is removed so the motion feels calm, not busy.
- People who have "reduce motion" turned on in their phone/computer settings see the image still.
- The "Gathering the family…" text stays where it is.

## Technical details
- `src/styles.css`: add `@keyframes orbit` (translate around a circle via rotate(0→360deg) translateX(8px) rotate(0→-360deg)) and `@utility animate-orbit { animation: orbit 3s linear infinite; }`, with `@media (prefers-reduced-motion: reduce)` disabling it.
- `src/components/oka/app-loading.tsx`: replace `animate-pulse` with `animate-orbit`.
- Verify in the browser that the image's transform changes over time on desktop and mobile.
