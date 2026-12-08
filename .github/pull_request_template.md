## What changed

## Sections affected

## Screenshots

<!-- Desktop and 375px mobile, before/after if it's a visual change. A short screen recording for motion changes. -->

## Checks

- [ ] `npm run build` and `npm run check:links` pass locally
- [ ] Design change: `npm run check:layout` is clean (375–1440 px), and checked by eye on desktop and at 375px
- [ ] Keyboard-only pass: visible focus; hero, ticker and menu operable
- [ ] Reduced motion: nothing moves or stays hidden with `prefers-reduced-motion: reduce`
- [ ] Every new photo goes through `Photo.astro` with `alt` text describing what is in it
- [ ] Copy is the design's; any new figure or quote is in README "Claims to verify" with its source
- [ ] Worker or `wrangler.jsonc` changed: `npm run check:worker` passes (signed out → sign-in, noindex, widget)
