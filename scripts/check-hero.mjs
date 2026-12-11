// Hero sync check: the hero's photo and its text (copy, label, counter) must change as one unit, so readable text is
// never over another slide's photo. A sampler in the page records every animation frame; wherever the text is more
// than half visible, the copy, the label, the counter and the photo on top must all be the same slide, and that
// photo must be decoded. Runs the timer, Next, Previous, rapid clicks, held arrow keys and Entertainment rounds, then
// the same page with prefers-reduced-motion (no autoplay, nothing animates, Next swaps photo and text in one frame).
//
//   npm run build && npm run check:hero                  # exit 1 on problems
//   npm run check:hero -- --video DIR                    # also record a video and two mid-change screenshots
//
// No new dependency: a globally installed Playwright, as scripts/check-layout.mjs. Without one it says so and exits 0.
// dist/ is served to the browser as https://v3.overyondrdev.com; nothing is fetched from the network.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const SITE = 'https://v3.overyondrdev.com';
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};
const VIDEO = arg('--video');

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
  console.log('hero check skipped: no Playwright (npm i -g playwright && npx playwright install chromium)');
  process.exit(0);
}
if (!existsSync(join(DIST, 'index.html'))) {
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
};
// The brand fonts: the Worker serves /fonts/* from R2 to signed-in people. Locally, YONDR_FONTS_DIR=<a folder outside
// the repository holding the woff2 files> serves them here; without it the metric-matched fallbacks show.
const FONTS_DIR = process.env.YONDR_FONTS_DIR;
const brandFont = (pathname) => {
  const f =
    FONTS_DIR && /^\/fonts\/205tf-[\w-]+\.woff2$/.test(pathname) && join(FONTS_DIR, pathname.slice(7));
  return f && existsSync(f) ? { status: 200, contentType: 'font/woff2', body: readFileSync(f) } : null;
};
async function serve(page) {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== SITE) return route.fulfill({ status: 204, body: '' }); // nothing leaves the machine
    const font = brandFont(url.pathname);
    if (font) return route.fulfill(font);
    let file = join(DIST, decodeURIComponent(url.pathname));
    if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory())
      file = join(DIST, url.pathname.replace(/\/+$/, ''), 'index.html');
    if (!existsSync(file)) file = join(DIST, '404.html');
    return route.fulfill({
      status: 200,
      contentType: TYPES[extname(file)] || 'application/octet-stream',
      body: readFileSync(file),
    });
  });
}

// Installed in the page: records the hero's state on every animation frame.
function installSampler() {
  const hero = document.querySelector('[data-hero]');
  const slides = [...hero.querySelectorAll('[data-slide]')];
  const copies = [...hero.querySelectorAll('[data-copy]')];
  const block = hero.querySelector('[data-slide-text]');
  const label = hero.querySelector('[data-label]');
  const counter = hero.querySelector('[data-counter]');
  const labels = copies.map((c) => c.getAttribute('aria-label').replace(/^\d+ of \d+: /, ''));
  const opacity = (el) => {
    let o = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement)
      o *= parseFloat(getComputedStyle(e).opacity);
    return o;
  };
  const S = (window.__hero = { samples: [], scene: '' });
  const sample = () => {
    // The photo you see: slides composited bottom to top by z-index, then document order.
    const layers = slides
      .map((s, k) => {
        const cs = getComputedStyle(s);
        return { k, op: parseFloat(cs.opacity), z: parseInt(cs.zIndex) || 0 };
      })
      .filter((l) => l.op > 0)
      .sort((a, b) => a.z - b.z || a.k - b.k);
    let rest = 1;
    const weight = slides.map(() => 0);
    for (let j = layers.length - 1; j >= 0; j--) {
      weight[layers[j].k] = rest * layers[j].op;
      rest *= 1 - layers[j].op;
    }
    const photo = weight.indexOf(Math.max(...weight));
    const img = slides[photo].querySelector('.shot.is-current img');
    S.samples.push({
      scene: S.scene,
      t: performance.now(),
      text: Math.min(opacity(block), opacity(label), opacity(counter)),
      copy: copies.findIndex((c) => getComputedStyle(c).visibility === 'visible'),
      label: labels.indexOf(label.textContent.trim()),
      counter: parseInt(counter.textContent) - 1,
      photo,
      weight: weight[photo],
      src: img.currentSrc.split('/').pop(),
      decoded: img.complete && img.naturalWidth > 0,
      changing: hero.classList.contains('is-changing'),
    });
  };
  const loop = () => {
    sample();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

const problems = [];
const report = [];
function analyse(samples, scene, { reduced = false } = {}) {
  const own = samples.filter((s) => s.scene === scene);
  let readable = 0;
  let mixed = 0;
  let minWeight = 1;
  const bad = [];
  for (const s of own) {
    if (reduced && s.text < 0.999) bad.push(`text at opacity ${s.text.toFixed(2)} with reduced motion`);
    if (s.text <= 0.5) {
      mixed++;
      continue;
    }
    readable++;
    minWeight = Math.min(minWeight, s.weight);
    const same = s.copy === s.photo && s.label === s.photo && s.counter === s.photo;
    if (!same)
      bad.push(
        `text ${s.text.toFixed(2)} visible: copy ${s.copy}, label ${s.label}, counter ${s.counter}, photo ${s.photo} (${s.weight.toFixed(2)})`,
      );
    if (s.weight < 0.5) bad.push(`text visible over a photo at only ${s.weight.toFixed(2)}`);
    if (!s.decoded) bad.push(`text visible over a photo that is not decoded (${s.src})`);
  }
  const changes = own.filter((s, k) => k && s.photo !== own[k - 1].photo).length;
  report.push(
    `${scene}: ${own.length} frames (${readable} with text readable, ${mixed} mid-change), ${changes} photo changes, ` +
      `photo under readable text at least ${(minWeight * 100).toFixed(0)}% opaque, ${bad.length ? 'FAIL' : 'ok'}`,
  );
  for (const b of [...new Set(bad)].slice(0, 5)) problems.push(`${scene}: ${b}`);
  if (!own.length) problems.push(`${scene}: no frames sampled`);
  return own;
}

const browser = await pw.chromium.launch();
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
  const page = await ctx.newPage();
  await serve(page);
  await page.goto(SITE + '/');
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.evaluate(installSampler);
  return { ctx, page };
}
const settled = (page) =>
  page.waitForFunction(
    () => {
      const h = document.querySelector('[data-hero]');
      return (
        !h.classList.contains('is-changing') &&
        !h
          .getAnimations({ subtree: true })
          .some(
            (a) =>
              a.playState === 'running' &&
              a.effect?.target?.closest?.('[data-slide-text], [data-label], [data-counter], [data-slide]') &&
              !(a instanceof CSSAnimation),
          )
      );
    },
    null,
    { timeout: 8000 },
  );
const scene = (page, name) => page.evaluate((n) => (window.__hero.scene = n), name);
const state = (page) =>
  page.evaluate(() => {
    const s = window.__hero.samples.at(-1);
    return s && { ...s, focus: document.activeElement?.getAttribute('aria-label') ?? '' };
  });

try {
  // ---------------------------------------------------------------- motion allowed
  const { ctx, page } = await open();
  await page.mouse.move(5, 795); // away from the hero: hover pauses it

  await scene(page, 'timer');
  await page.waitForFunction(() => window.__hero.samples.at(-1)?.counter === 3, null, { timeout: 30000 });
  await settled(page);

  const next = page.locator('[data-next]');
  const prev = page.locator('[data-prev]');
  await scene(page, 'next');
  await next.click();
  await settled(page);
  const afterNext = await state(page);
  if (afterNext.counter !== 0) problems.push(`next: ended on slide ${afterNext.counter + 1}, expected 1`);
  const announced = await page.locator('[data-announce]').textContent();
  if (!/^1 of 4: Entertainment/.test(announced)) problems.push(`next: announced "${announced}"`);
  if (afterNext.focus !== 'Next photo') problems.push(`next: focus moved to "${afterNext.focus}"`);

  await scene(page, 'previous');
  await prev.click();
  await settled(page);
  if ((await state(page)).counter !== 3) problems.push('previous: did not go back to slide 4');

  await scene(page, 'rapid clicks');
  for (let k = 0; k < 5; k++) await next.click({ delay: 0 }).then(() => page.waitForTimeout(40));
  await settled(page);
  const rapid = await state(page);
  if (rapid.counter !== (3 + 5) % 4)
    problems.push(`rapid clicks: settled on ${rapid.counter + 1}, expected ${((3 + 5) % 4) + 1}`);

  await scene(page, 'arrow keys');
  await next.focus();
  for (let k = 0; k < 7; k++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(30); // a held key repeats about every 30 ms
  }
  await settled(page);
  for (let k = 0; k < 3; k++) {
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(250);
  }
  await settled(page);
  const keys = await state(page);
  if (keys.counter !== (rapid.counter + 7 - 3 + 8) % 4)
    problems.push(`arrow keys: settled on ${keys.counter + 1}`);
  if (keys.focus !== 'Next photo') problems.push(`arrow keys: focus moved to "${keys.focus}"`);

  // Entertainment rounds: each visit shows a new concert photo, decoded before the text arrives.
  await scene(page, 'entertainment rounds');
  const seen = [];
  for (let k = 0; k < 16; k++) {
    await next.click();
    await settled(page);
    const s = await state(page);
    if (s.counter === 0) seen.push(s.src);
  }
  if (new Set(seen.map((f) => f.split('.')[0])).size < seen.length)
    problems.push(`entertainment rounds: a photo repeated too soon (${seen.join(', ')})`);
  report.push(`entertainment rounds: ${seen.map((f) => f.split('.')[0]).join(' → ')}`);

  const samples = await page.evaluate(() => window.__hero.samples);
  for (const name of ['timer', 'next', 'previous', 'rapid clicks', 'arrow keys', 'entertainment rounds'])
    analyse(samples, name);
  // How long one change takes, from the first frame of it to the last.
  const runs = [];
  let start = null;
  for (const s of samples.filter((x) => x.scene === 'next' || x.scene === 'previous')) {
    if (s.changing && start === null) start = s.t;
    if (!s.changing && start !== null) (runs.push(s.t - start), (start = null));
  }
  report.push(`one change (decode + animation): ${runs.map((r) => Math.round(r) + ' ms').join(', ')}`);
  await ctx.close();

  // ---------------------------------------------------------------- reduced motion
  {
    const { ctx, page } = await open({ reducedMotion: 'reduce' });
    await scene(page, 'reduced motion');
    await page.waitForTimeout(7000);
    const still = await state(page);
    if (still.counter !== 0) problems.push('reduced motion: the hero advanced on its own');
    const running = await page.evaluate(
      () =>
        document
          .querySelector('[data-hero]')
          .getAnimations({ subtree: true })
          .filter((a) => a.playState === 'running').length,
    );
    if (running) problems.push(`reduced motion: ${running} hero animation(s) running`);
    await page.locator('[data-next]').click();
    await page.waitForTimeout(600);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(600);
    const s = await state(page);
    if (s.counter !== 2) problems.push(`reduced motion: Next and → ended on ${s.counter + 1}, expected 3`);
    const own = analyse(await page.evaluate(() => window.__hero.samples), 'reduced motion', {
      reduced: true,
    });
    const inBetween = own.filter((x) => x.weight < 0.999).length;
    if (inBetween) problems.push(`reduced motion: ${inBetween} frame(s) with two photos showing`);
    await ctx.close();
  }

  // ---------------------------------------------------------------- video and mid-change screenshots
  if (VIDEO) {
    mkdirSync(VIDEO, { recursive: true });
    const { ctx, page } = await open({ recordVideo: { dir: VIDEO, size: { width: 1280, height: 800 } } });
    await page.mouse.move(5, 795);
    await page.waitForTimeout(1500);
    const next = page.locator('[data-next]');
    // Two timer changes, then Next through two Entertainment rounds; screenshots part-way through one change.
    await page.waitForFunction(() => window.__hero.samples.at(-1)?.counter === 2, null, { timeout: 20000 });
    await settled(page);
    await page.waitForTimeout(1200);
    await next.click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: join(VIDEO, 'mid-change-1-text-out.png') });
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(VIDEO, 'mid-change-2-text-in.png') });
    await settled(page);
    for (let k = 0; k < 8; k++) {
      await page.waitForTimeout(1300);
      await next.click();
      await settled(page);
    }
    await page.waitForTimeout(1000);
    const video = page.video();
    await ctx.close();
    renameSync(await video.path(), join(VIDEO, 'hero-sync.webm'));
    report.push(`video and screenshots in ${VIDEO}`);
  }
} finally {
  await browser.close();
}

console.log(report.join('\n'));
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n` + problems.join('\n'));
  process.exit(1);
}
console.log('\nhero check: photo and text always change together');
