# overyondr.com — V3

A new design concept for the Yondr marketing site: **"Be Here Now"**, the V3 homepage design (Claude Design canvas
"Yondr Homepage — Be Here Now Edits", December 2026), built as a dynamic, animated page with Yondr photography in
place of the design's illustrations. It is a static [Astro](https://astro.build) site served by one small Cloudflare
Worker (`worker/index.js`), the same pattern as V2.

- Live (Yondr sign-in): **https://v3.overyondrdev.com**, also listed in the Dev Portal's Website Review
  (`overyondrdev.com/website`) beside V1 and V2.
- V1 ([overyondr-website-v1](https://github.com/Overyondrdev/overyondr-website-v1)) is the Squarespace replica, the dev
  portal, the sign-in and the platform docs (the [handbook](https://github.com/Overyondrdev/overyondr-website-v1/blob/main/docs/handbook/README.md)).
  V2 ([overyondr-website-v2](https://github.com/Overyondrdev/overyondr-website-v2)) is the redesign heading for
  cutover. V3 is a concept: it has the home page only and never gets public hosts.

## Run locally

```sh
nvm use               # Node 22
npm ci
npm run dev           # http://localhost:4321 (pages only, no Worker)
npm run build         # type check + build (images are generated here: AVIF, WebP, JPEG)
npm run check:links   # after a build: every internal link and asset resolves
npm run check:layout  # after a build: layout check at 375, 768, 1024, 1280 and 1440 px (handbook 13)
npm run check:worker  # after a build: sign-in, noindex, widget and headers through two local Workers
npm run check:hero    # after a build: hero photo and text change together (timer, buttons, keys, reduced motion)
npm run preview       # after a build: the real Worker via wrangler dev (signed out without .dev.vars)
```

To see the page signed in through the real Worker: put `DEV_EMAIL="you@overyondr.com"` in `.dev.vars` (git-ignored;
only honoured on localhost), then `npm run build && npm run preview` and open `http://localhost:8787`. Because the
Worker has a custom-domain route, `wrangler dev` sends requests with the `v3.overyondrdev.com` host, where DEV_EMAIL is
ignored; `scripts/check-worker.mjs` shows how to run it without the route (a scratch config in `.wrangler/check/`).

## The page

| Section                    | Source                         | What moves                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav                        | `src/pages/index.astro`        | Sticky; condenses into a blurred bar after 40 px, hides on scroll down and returns on scroll up; lime reading-progress line; current section underlined; menu disclosure below 1080 px                                                                                                                                                                                                                              |
| Hero                       | `slides` in `src/data/home.ts` | Letters of "Be here now." rise out of a mask; 4 slides every 6 s, photo and text changing as one unit (below) with a slow push-in (the Entertainment slide shows the next of its 6 concert photos each time it comes round); the label pill shows time to the next photo; pause/play, previous/next, arrow keys; pauses on hover, focus, off screen and in a background tab; the card sinks back as you scroll past |
| Stats                      | `stats`                        | Odometer digits roll to the real figure when in view                                                                                                                                                                                                                                                                                                                                                                |
| In the news strip          | `outlets`                      | Ticker (Web Animations API) that speeds up with scroll velocity; pauses on hover; Pause button                                                                                                                                                                                                                                                                                                                      |
| Why Yondr, How Yondr works | `beats`, `pillars`, `venues`   | Headlines rise word by word; cards stagger in; pointer spotlight on cards; venue cards fill from the pointer                                                                                                                                                                                                                                                                                                        |
| Find your space            | `spaces`                       | Photos move inside their frames (parallax); the Entertainment card cross-fades through 5 concert photos (6 s each, pause button, holds on hover/focus); odometers                                                                                                                                                                                                                                                   |
| Photo strip                | `filmstrip`                    | Vertical scroll pans the photos sideways                                                                                                                                                                                                                                                                                                                                                                            |
| Press                      | `stories`, `quote`             | Cards tilt on hover; the pull quote's words light up as you read down                                                                                                                                                                                                                                                                                                                                               |
| Closing CTA                | `src/pages/index.astro`        | Soft light fields drift; magnetic buttons                                                                                                                                                                                                                                                                                                                                                                           |
| 404                        | `src/pages/404.astro`          | —                                                                                                                                                                                                                                                                                                                                                                                                                   |

Links the design leaves without a destination (`href="#"`: About, Products, Research, "Learn more", "Explore …",
"View All Press", "Talk To Us") show a short note ("isn't part of the V3 concept yet") instead of navigating.

## Design system

- **Tokens:** `src/styles/global.css` `:root`, taken from the design: forest `#1c2a12`, moss `#2b3a20`, olive
  `#33452a`, leaf `#3a4f22`, lime `#dcff5e`, cream `#f2f5dc`, line `#c9d3b4`, mist `#d6dec4`; radii 28/24/20 px;
  content width 1240 px; gutters 5 vw (≥ 16 px), with the right gutter at least 48 px (38 px on phones) for the feedback
  tab (`--gutter-end`, handbook 13).
- **Type:** the Yondr brand fonts, Exposure and Milling (205TF), per the brand hierarchy (overyondr-website-v1
  handbook 13 "Brand type"): display, H1 and the serif headings Exposure [-20] (`--serif`), H2 Milling Triplex 1.5mm,
  eyebrows and labels Exposure [-50] uppercase, buttons Exposure [-50], text Milling Triplex 1mm (`--sans`).
  `public/yondr-type.css` and `worker/yondr-fonts.js` are **unchanged copies** of V1's `scripts/shared/yondr-type.css`
  and `scripts/shared/fonts.js` (CI compares; never edit them here). The font files are never in this repository
  (`scripts/check-licensed-fonts.mjs` fails the build): the Worker serves `/fonts/*` from the private R2 bucket
  `yondr-v1-licensed-fonts` (binding `YONDR_FONTS`) to signed-in people only. Locally, run the checks with
  `YONDR_FONTS_DIR=<folder outside the repo with the woff2 files>` to see them; otherwise the metric-matched
  fallbacks show (`check:links` skips `/fonts/205tf-…`: only the Worker serves them). The logo is the official wordmark file (`public/brand/yondr-off-white.svg`), never typeset.
- **Photos:** `src/components/Photo.astro` renders every photo as `<picture>` with AVIF (q45), WebP (q70) and JPEG
  (q72) at several widths, width/height set, lazy except the first hero photo (`fetchpriority="high"`). Originals in
  `src/assets/images` are downscaled to a 2400 px long edge.

### Motion system

Native CSS and Web APIs only, no animation library.

- **Resting state = final state.** Animations only add a "from"; without JavaScript every element is visible. The
  `motion` class on `<html>` opts in to reveals and is removed again if `src/scripts/motion.ts` hasn't started in 4 s.
- **Reveals** (`data-reveal`, `data-split`, `data-odo`): IntersectionObserver, once, transform/opacity only.
- **Scroll-driven** (CSS `animation-timeline: scroll()/view()`, inside `@supports`): reading progress, hero sink,
  parallax, the photo strip pan, the quote light-up, sheet edges, the "how" headline drift. Where unsupported,
  `motion.ts` adds a small rAF parallax and the photo strip is a sideways-scrollable row.
- **Pointer** (fine pointers only): spotlight, venue fill, magnetic buttons.
- **Hero slide change** (`motion.ts`, one timeline for the timer, Previous/Next, the arrow keys): the next photo is
  decoded first (`img.decode()`, at most 1.2 s, then it changes anyway); the text (copy, label, counter) fades out and
  up (0–240 ms) while the new photo fades in on top of the old one (100–500 ms); the text swaps while invisible and
  rises in once the photo is fully in place (500–860 ms). Text is only readable over its own photo, so the measured
  contrast holds. The push-in restarts with each photo, the countdown bar resets as the change starts. Input during a
  change is queued to the latest target. Moving with the buttons or keys announces the slide (a polite live region);
  autoplay doesn't. `npm run check:hero` samples every frame and fails if readable text and photo disagree.
- **prefers-reduced-motion: reduce:** no autoplay (the hero starts paused), no ticker (one static row), no parallax,
  no reveals; durations collapse to ~0. Checked: no running animations and nothing hidden.
- **Performance:** GPU-friendly properties only, no layout-shifting animation (Lighthouse CLS 0), smooth scrolling only
  for in-page link clicks.

## Photography

From the Yondr photography folder in Google Drive (owner's request, 8 Dec 2026). The folder has school and product
photos only, no concerts, courtrooms or testing centers, so the hero uses the closest match in mood and the captions
(`alt`) describe what is really in each photo.

| Slot (design illustration)                           | Photo                                                       | File                                                                                                                                               |
| ---------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero 1, Entertainment · At the show (concert crowd)  | 6 placeholder concert photos (below)                        | `placeholder-…`                                                                                                                                    |
| Hero 2, Education · In class (students at a table)   | Yondr_108-2: students at classroom desks, pouch on the desk | `classroom-desk-pouch.jpg`                                                                                                                         |
| Hero 3, Courtrooms · In court (courtroom gallery)    | YONDR_HORIZONTAL: pouch with phone, earbuds, keys, watch    | `pouch-flat-lay.jpg`                                                                                                                               |
| Hero 4, Testing centers (exam desks)                 | Yondr_142: a student at a wall-mounted unlocking station    | `unlock-station-hallway.jpg`                                                                                                                       |
| Education card (students at a table)                 | Yondr_080-2: three students on a garden walkway             | `students-walkway.jpg`                                                                                                                             |
| Entertainment card (concert crowd)                   | 5 placeholder concert photos (below)                        | `placeholder-…`                                                                                                                                    |
| Photo strip (new), with 3 placeholder concert photos | Yondr_133-2, 138, 129-2, 145, 140-2, 118                    | `smile-sealing-pouch.jpg`, `locker-pouch.jpg`, `backpack-bench.jpg`, `student-unlocking.jpg`, `locker-celebration.jpg`, `pouch-unlocking-base.jpg` |

Not used: Yondr_075, 120-2, 122, 125-2, 137-2, 144 (similar to the chosen ones). `friends-walking-arches.jpg`
(Yondr_065-2) and `friends-on-wall.jpg` (Yondr_123-2), the earlier stand-ins for the Entertainment slots, stay in
`src/assets/images` but aren't on the page.

### Placeholder concert photos

> **Placeholders, not Yondr photography.** The owner supplied these concert and festival photos on 9 Dec 2026 to fill
> the Entertainment slots for now. They must be replaced with licensed Yondr photography before any public launch. Every
> file is named `placeholder-*.jpg` in `src/assets/images`; the list is also marked in `src/data/home.ts`.

| File (`src/assets/images/`)                | Supplied as | Where it is used                                |
| ------------------------------------------ | ----------- | ----------------------------------------------- |
| `placeholder-concert-crowd-from-stage.jpg` | ent-7       | Hero, Entertainment slide, frame 1 (first view) |
| `placeholder-festival-stage-night.jpg`     | ent-10      | Hero, Entertainment slide, frame 2              |
| `placeholder-concert-hall-balconies.jpg`   | ent-8       | Hero, Entertainment slide, frame 3              |
| `placeholder-singer-purple-lights.jpg`     | ent-13      | Hero, Entertainment slide, frame 4              |
| `placeholder-festival-crowd-glow.jpg`      | ent-26      | Hero, Entertainment slide, frame 5              |
| `placeholder-band-from-stage.jpg`          | ent-15      | Hero, Entertainment slide, frame 6              |
| `placeholder-fans-at-barrier.jpg`          | ent-14      | Entertainment card, frame 1                     |
| `placeholder-singer-reaching-fans.jpg`     | ent-9       | Entertainment card, frame 2                     |
| `placeholder-festival-sunset-crowd.jpg`    | ent-12      | Entertainment card, frame 3                     |
| `placeholder-festival-dancing-sun.jpg`     | ent-16      | Entertainment card, frame 4                     |
| `placeholder-crowd-clapping-stage.jpg`     | ent-11      | Entertainment card, frame 5                     |
| `placeholder-heart-hands-crowd.jpg`        | ent-17      | Photo strip, 2nd photo                          |
| `placeholder-performer-backlit.jpg`        | ent-19      | Photo strip, 5th photo                          |
| `placeholder-confetti-crowd.jpg`           | ent-23      | Photo strip, 8th photo                          |

Left out of the supplied set: ent-20 ("Riot Stage" / "Riot Fest" banner), ent-21 (a festival name and a sponsor logo),
ent-22 (song lyrics on screens), ent-18 (a readable "No climbing" sign, and many phones held up), ent-24 and ent-25 (a
phone held up to film, off-message for device-free shows). Alt text describes each scene and never names people,
artists or venues.

How they cycle: the hero's Entertainment slide shows one photo per visit and moves to the next each time the slide
comes round (the existing 6 s timer, pause button and push-in apply; the swap happens while the slide is hidden, and
the slide only changes once that photo is decoded; if it isn't ready in time the slide keeps its last photo).
The Entertainment card cross-fades every 6 s (1.6 s fade), holds on hover and focus, off screen and in a background
tab, and has its own pause button. Only the first frame of each set is in the HTML's `src`/`srcset`; later frames are
written as `data-srcset` (`Photo.astro` `defer`) and loaded by `motion.ts` after the page's `load` event, one ahead
of when they're needed. With reduced motion (or without JavaScript) each set shows its first photo only and nothing
else loads.

## Claims to verify

Copy is the design's, as-is. These factual claims come from the design; the sources found so far are V2's (README
"Before launch") and should be confirmed before any of this goes public:

- **12 years** creating device-free spaces (design; V2 says "Since 2014").
- **3M+ students** in Yondr schools (V2: NBER research post).
- **20M+ phones** secured at live events (V2: Billboard post).
- **48 countries** with Yondr spaces (V2: overyondr.com `/yondr-global` and `/phone-free-schools`).
- **"Yondr in the news" outlets** NPR, The Washington Post, The Wall Street Journal, CNN, Forbes, Vox, The Atlanta
  Journal-Constitution: each has at least one article in V2's press list (`src/data/press.ts`).
- **Press cards:** CNN "Cell Phone Distraction Called 'Major Problem'" (3 Sep 2024), WSJ "What Does It Take to Stop
  Checking Your Phone?", Forbes "Meet Yondr, The Startup Helping Schools Ban Cell Phones" (29 Aug 2024, our PDF copy):
  linked to the articles V2 cites.
- **Pull quote:** the design shortens a sentence from The Washington Post (17 Mar 2025). It is shown with an ellipsis
  ("…truly there…") and linked; the speaker (quoted by the Post) is not named in the design.
- Program claims to confirm with the team: "a dedicated specialist", "an annual review", "accommodation-ready" pouches,
  "unlock stations", "pouches for phones and laptops", "Nothing is confiscated and everyone keeps their phone".

## Sign-in and the Worker

`worker/index.js`, every request (static files included, `assets.run_worker_first: true`):

1. Yondr sign-in: the shared `yondr_session` cookie, checked with `worker/yondr-session.js`, a **byte-identical copy**
   of overyondr-website-v1 `auth/src/session.js` (never edit it here). Signed out: GET/HEAD → 302 to
   `https://auth.overyondrdev.com/login?return=<url>`, anything else → 401 JSON. `PUBLIC_HOSTS` is empty.
2. `public/_headers` (Cloudflare doesn't apply it to Worker responses).
3. Trailing slash → 301 (`/about/` → `/about`).
4. On `*.overyondrdev.com` and localhost: `X-Robots-Tag: noindex` on every response, and the feedback widget
   `<script src="https://feedback.overyondrdev.com/widget.js" data-project="v3" data-toolbar="website" defer>` before
   `</body>` on HTML. `robots.txt` disallows everything and every page has `<meta name="robots" content="noindex">`.

`workers_dev` and `preview_urls` are `false`. `npm run check:worker` checks all of this.

## Deploy

Worker **`overyondr-website-v3`**, custom domain **v3.overyondrdev.com** (`wrangler.jsonc`). **Cloudflare Workers
Builds** is connected to this repository (trigger "Deploy main", the same build token as V2): every merge to `main` is
built (`npm run build`) and deployed (`npx wrangler deploy`), live about a minute later. No Cloudflare secrets are in
GitHub. Then check https://v3.overyondrdev.com signed out (302 to the sign-in) and signed in.

`npm run deploy` also works from a machine with a real Cloudflare login. It does not work from Claude cloud sessions:
their proxy replaces the Workers static-assets upload token, so the asset upload fails with 401 (use Workers Builds).

CI (`.github/workflows/ci.yml`, the **build** check): secret scan, Prettier, build, links, Worker syntax and dry-run
bundle, `check:worker`, and that `worker/yondr-session.js` and `scripts/layout.mjs` match overyondr-website-v1.

## Checks (December 2026)

- Layout check: clean at 375, 768, 1024, 1280 and 1440 px (home and 404).
- Lighthouse (local, through the Worker, widget included): mobile Performance 99, Accessibility 96 → fixed the one
  finding (aria-label on a `<p>`); desktop Performance 100; LCP 2.1 s mobile / 0.5 s desktop, CLS 0, TBT 80 ms.
  SEO scores low on purpose (noindex).
- Hero text contrast measured on every photo at 375/768/1440 px: worst case 4.85:1 against the 95th-percentile
  background.
- Placeholder concert photos (9 Dec 2026): hero text contrast re-measured on all 6 Entertainment frames at 375/768/1440
  px, worst 5.37:1 (no scrim change needed; the school slides measure 4.65:1 and up with the same method). Lighthouse
  mobile with gzip like Cloudflare: Performance 98–99 (main 99), LCP 2.1–2.4 s, CLS 0; desktop 100. Only the first
  hero frame is fetched before `load`; reduced motion fetches no later frames.
- Hero photo and text in sync (9 Dec 2026, `npm run check:hero`): every frame sampled through the timer, Next,
  Previous, rapid clicks, repeated arrow keys and 16 Next presses (4 Entertainment rounds, a new photo each): readable
  text was always over its own photo, at least 99% opaque and decoded; one change takes about 860 ms. Reduced motion:
  no autoplay, no running animation, photo and text swap in one frame. Lighthouse mobile (gzip): Performance 99, LCP
  2.1–2.2 s, CLS 0.
