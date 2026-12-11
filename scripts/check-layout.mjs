// Layout check of every V3 page (handbook 13 "Previews, text and the feedback tab": previews and text never overlap,
// leave room for the feedback tab, no clipped text, no sideways scroll).
//
//   npm run build && npm run check:layout                 # every page at 375, 768, 1024, 1280 and 1440 px; exit 1 on problems
//   npm run check:layout -- --pages /,/404                # only these pages
//   npm run check:layout -- --widths 375,1280             # only these widths
//   npm run check:layout -- --shots DIR                   # also save 2x full-page screenshots into DIR
//   npm run check:layout -- --base http://localhost:8787  # check a running `npm run preview` instead of dist/
//
// scripts/layout.mjs is a byte-identical copy of the canonical helper (overyondr-website-v1 scripts/layout.mjs):
// never edit it here; copy it unchanged when the canonical one changes.
//
// No new dependency: it uses a globally installed Playwright (`npm i -g playwright` and
// `npx playwright install chromium`; Claude cloud sessions have one), or the repository's dev dependency.
// Without either it says so and exits 0.
// By default nothing is deployed or signed in: the built pages in dist/ are served to the browser as
// https://v3.overyondrdev.com, with the feedback widget added the way the Worker adds it (worker/index.js), so the
// tab and the website toolbar are where they will be. The widget is the live widget.js; its API is answered here, so
// nothing reaches the feedback tool. If widget.js can't be fetched, the tab's usual place is checked instead.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { layoutProblems, LAYOUT_DEFAULTS } from './layout.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// The built pages: dist/index.html is /, dist/<name>/index.html is /<name>, dist/404.html is /404.
const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
async function listPages() {
  const { readdirSync } = await import('node:fs');
  const pages = [{ path: '/' }, { path: '/404' }];
  for (const d of readdirSync(DIST, { withFileTypes: true }))
    if (d.isDirectory() && !d.name.startsWith('_') && existsSync(join(DIST, d.name, 'index.html')))
      pages.push({ path: '/' + d.name });
  return pages;
}
async function resolvePath(pathname) {
  const p = decodeURIComponent(pathname).replace(/\/+$/, '');
  for (const f of [join(DIST, p), join(DIST, p, 'index.html'), join(DIST, p + '.html')])
    if (f.startsWith(DIST) && existsSync(f) && !(await import('node:fs')).statSync(f).isDirectory()) return f;
  return null;
}

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};
const SHOTS = arg('--shots');
const BASE = arg('--base');
const WIDTHS = (arg('--widths') || '375,768,1024,1280,1440').split(',').map(Number);
const SITE = 'https://v3.overyondrdev.com';
const FEEDBACK = 'https://feedback.overyondrdev.com';
const EMAIL = 'you@overyondr.com'; // fictional
const WIDGET = `<script src="${FEEDBACK}/widget.js" data-project="v3" data-toolbar="website" defer></script>`;

// V3's cards: the tiles that pair a photo with text, and every boxed card.
const OPTS = {
  cards: `${LAYOUT_DEFAULTS.cards}, .space-card, .story, .venue, .beat, .pillar, .quote-card, .cta-card`,
};

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try {
    return req(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright'));
  } catch {}
  try {
    return req('playwright');
  } catch {}
  return null;
}
const pw = loadPlaywright();
if (!pw) {
  console.log('layout check skipped: no Playwright (npm i -g playwright && npx playwright install chromium)');
  process.exit(0);
}
if (!BASE && !existsSync(join(DIST, 'index.html'))) {
  console.error('dist/ has no pages: run npm run build first');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
};
// The brand fonts: the Worker serves /fonts/* from R2 to signed-in people. Locally, YONDR_FONTS_DIR=<a folder outside
// the repository holding the woff2 files> serves them here; without it the metric-matched fallbacks show.
const FONTS_DIR = process.env.YONDR_FONTS_DIR;
const brandFont = (pathname) => {
  const f =
    FONTS_DIR && /^\/fonts\/205tf-[\w-]+\.woff2$/.test(pathname) && join(FONTS_DIR, pathname.slice(7));
  return f && existsSync(f) ? { status: 200, contentType: 'font/woff2', body: readFileSync(f) } : null;
};
async function siteResponse(pathname) {
  const font = brandFont(pathname);
  if (font) return font;
  const file = (await resolvePath(pathname)) || join(DIST, '404.html');
  let body = readFileSync(file);
  if (file.endsWith('.html')) body = body.toString().replace('</body>', `${WIDGET}</body>`); // as worker/index.js
  return { status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body };
}

async function quietFeedback(page, origin) {
  const cors = {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'content-type, x-yondr-feedback',
    'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
    'content-type': 'application/json',
  };
  await page.route(`${FEEDBACK}/api/**`, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({
          status: 200,
          headers: cors,
          body: JSON.stringify({
            email: EMAIL,
            name: 'You',
            admin: false,
            role: 'user',
            items: [],
            enabled: false,
          }),
        }),
  );
}

// Scroll through the page so lazy images load and scroll reveals ([data-reveal], [data-split]) finish, then back up.
async function settle(page) {
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
    window.scrollTo(0, 0);
    await document.fonts.ready;
  });
  await page.waitForTimeout(900);
}

const only = arg('--pages');
const paths = only ? only.split(',') : (await listPages()).map((p) => p.path);
const origin = BASE ? new URL(BASE).origin : SITE;
const browser = await pw.chromium.launch();
let checked = 0;

// One browser context per width, all widths at once (each walks the pages in order).
async function checkWidth(width) {
  const problems = [];
  const ctx = await browser.newContext({
    viewport: { width, height: width < 700 ? 800 : 900 },
    deviceScaleFactor: SHOTS ? 2 : 1,
  });
  // The website tour has been seen (widget cookie), so the page itself is checked, not the tour on top of it.
  await ctx.addCookies([
    {
      name: 'yfb_tour',
      value: 'done',
      domain: BASE ? new URL(BASE).hostname : '.overyondrdev.com',
      path: '/',
    },
  ]);
  const page = await ctx.newPage();
  if (!BASE)
    await page.route(`${SITE}/**`, async (r) =>
      r.fulfill(await siteResponse(new URL(r.request().url()).pathname)),
    );
  await quietFeedback(page, origin);
  for (const path of paths) {
    const label = `${path} at ${width}px`;
    try {
      await page.goto(origin + path);
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      await settle(page);
      const found = new Set(await layoutProblems(page, OPTS));
      for (const p of found) problems.push(`${label}: ${p}`);
      if (SHOTS) {
        mkdirSync(SHOTS, { recursive: true });
        const name = (path === '/' ? 'home' : path.slice(1).replace(/\W+/g, '-')) + `-${width}.png`;
        await page.screenshot({ path: join(SHOTS, name), fullPage: true });
      }
      checked++;
    } catch (e) {
      problems.push(`${label}: could not check (${e.message.split('\n')[0]})`);
    }
  }
  await ctx.close();
  return problems;
}

let problems = [];
try {
  problems = (await Promise.all(WIDTHS.map(checkWidth))).flat();
} finally {
  await browser.close();
}
if (problems.length) {
  console.log(`layout problems (${problems.length}):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`layout clean: ${paths.length} pages at ${WIDTHS.join(', ')} px (${checked} checks)`);
