# overyondr.com V3 — instructions for Claude

**Start with the [overyondrdev.com Handbook](https://github.com/Overyondrdev/overyondr-website-v1/blob/main/docs/handbook/README.md)**:
the single source of truth for the whole platform (what runs where, sign-in without Cloudflare seats, portals, people
directory, operations, auto-fix, how we work, runbooks, decisions). If your change alters what it says, update it in
the same work (a PR in overyondr-website-v1).

This repository is **V3**, a design concept for the Yondr marketing site: the "Be Here Now" homepage design, built as
a dynamic, animated page with Yondr photography (owner's request, 8 Dec 2026). It sits beside V1 (the Squarespace
replica) and V2 (the redesign heading for cutover) in the Dev Portal's Website Review. It has the home page only.
Don't copy V1 or V2 code here, except the shared files named below.

A static Astro site (`src/`, built into `dist/`) served by one small Cloudflare Worker (`worker/index.js`,
`wrangler.jsonc`). README.md has the page map, motion system, photography and the claims to verify.

**Read [docs/PLATFORM.md](https://github.com/Overyondrdev/overyondr-website-v1/blob/main/docs/PLATFORM.md) before
changing sign-in, deploys, DNS or Cloudflare settings**, and
[docs/OPERATIONS.md](https://github.com/Overyondrdev/overyondr-website-v1/blob/main/docs/OPERATIONS.md) for how
sessions work (both in the V1 repository).

## Where things deploy

- Worker **`overyondr-website-v3`**, host **https://v3.overyondrdev.com** (a `custom_domain` route in
  `wrangler.jsonc`). Once Cloudflare Workers Builds is connected, every merge to `main` is built and deployed; until
  then deploy with `npm run deploy`.
- V3 never gets public hosts: no overyondr.com routes, `PUBLIC_HOSTS` stays empty.
- Keep `workers_dev` and `preview_urls` `false` in `wrangler.jsonc`.

## Sign-in (every request)

All of overyondrdev.com requires the **Yondr Google sign-in** (verified `@overyondr.com` accounts, `yondr-auth` at
`auth.overyondrdev.com`). Cloudflare Access is set to **Bypass**, so the Worker is the only thing keeping V3 private:

- `assets.run_worker_first: true`: every request, static files included, goes through `worker/index.js` first.
- `worker/yondr-session.js` is an **unchanged copy** of `auth/src/session.js` in the V1 repository: never edit or
  reformat it here; copy it again, unchanged, when upstream changes (in a PR of its own).
- Signed out: `GET`/`HEAD` → 302 to `https://auth.overyondrdev.com/login?return=<url>`; anything else → 401 JSON.
- Local dev: `DEV_EMAIL="someone@overyondr.com"` in `.dev.vars` (git-ignored) signs you in on localhost only. Never
  set it on a deployed Worker.
- On `*.overyondrdev.com` and localhost: `X-Robots-Tag: noindex` and the feedback widget
  (`data-project="v3" data-toolbar="website"`) on HTML. After any Worker change: `npm run build && npm run check:worker`.

## How to ship a change

1. Branch from `main` (`design/<short-name>`, `content/<thing>` or `fix/<thing>`).
2. `npm ci` (first time), make the change, `npm run build`, `npm run check:links`, and for a design change
   `npm run check:layout` (375–1440 px: no text over photos in cards, no clipped text, no sideways scroll, nothing
   under the feedback tab). After a Worker change, `npm run check:worker`.
3. `npm run format` before committing (CI runs `prettier --check`).
4. Push the branch, open a PR into `main` with `.github/pull_request_template.md`, wait for the **build** check.
5. **When the PR is ready, merge it yourself (squash)** (owner's standing instruction, OPERATIONS.md §2): checks green,
   branch up to date, docs updated, no open review questions. Then check v3.overyondrdev.com and say what you checked.
   Still ask first for: DNS changes, attaching or moving domains, and anything the owner asked to approve.

Never force-push `main`. Never commit `dist/`, `node_modules/`, `.dev.vars`, `.env*`, secrets or personal email
addresses (this repository is public).

## Rules

- Copy is the design's, as-is. Never invent quotes, statistics or legal facts; every figure must be in the design
  and in README "Claims to verify".
- Photos go in `src/assets/images` (long edge ≤ 2400 px) and are rendered with `src/components/Photo.astro`
  (AVIF/WebP/JPEG, sizes, width/height). Every photo has `alt` text that describes what is in it; never name people.
- Use the tokens in `src/styles/global.css`; don't hard-code new colours, radii or font sizes.
- Brand type (Exposure + Milling) only through the tokens; `public/yondr-type.css` and `worker/yondr-fonts.js` are
  unchanged copies of V1's `scripts/shared/` files (CI compares). Never commit a 205TF font file (the build fails).
- Motion: native CSS and Web APIs only (no animation library without asking). Transform/opacity only; the resting
  style is the final state; everything that moves stops under `prefers-reduced-motion`; anything that moves for more
  than 5 s has a pause control.
- Previews and text never overlap (handbook 13); content keeps the feedback tab's strip clear with `--gutter-end`.
  `scripts/layout.mjs` is a byte-identical copy of V1's canonical helper: never edit it here.
- Accessible: semantic headings, visible focus, keyboard-operable controls, AA contrast (text over photos measured on
  every slide), works at 375 px with no horizontal scroll.
- Plain Astro + CSS + small vanilla TS (plain JS in `worker/`). Ask before adding a dependency or a UI framework.
- Analytics tags are not on the dev site.
