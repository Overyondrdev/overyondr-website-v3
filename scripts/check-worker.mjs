// Checks the V3 Worker over HTTP against two local `wrangler dev` Workers (nothing is deployed). Run after a build:
//
//   npm run build && npm run check:worker
//
// Worker 1 is worker/index.js as committed, with no DEV_EMAIL: every host and path must send a signed-out visitor
// to the Yondr sign-in (302), and anything but GET/HEAD gets 401.
// Worker 2 is the same code with a scratch DEV_EMAIL (a fictional address, in .wrangler/check/, git-ignored and
// deleted at the end): on localhost it is signed in, so this checks noindex, the feedback widget (data-project="v3")
// on HTML only, the trailing-slash 301, the 404 page and _headers. DEV_EMAIL must never sign anyone in on
// v3.overyondrdev.com.
// The brand fonts (/fonts/*, worker/yondr-fonts.js): signed out they get the sign-in redirect like everything else;
// signed in, a stand-in file put in the signed-in Worker's local bucket (a few bytes, not a font) comes back as
// font/woff2, same-origin only, privately cached; an unknown file is a 404.
import { execFileSync, spawn } from 'node:child_process';
import { mkdir, readFile, rm, writeFile, access } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, '.wrangler/check');

await access(join(ROOT, 'dist/index.html')).catch(() => {
  console.error('dist/ is missing: run `npm run build` first.');
  process.exit(1);
});

const wrangler = JSON.parse(
  (await readFile(join(ROOT, 'wrangler.jsonc'), 'utf8'))
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/,(\s*[}\]])/g, '$1'),
);
if (wrangler.workers_dev !== false || wrangler.preview_urls !== false)
  throw new Error('wrangler.jsonc: workers_dev and preview_urls must both be false');
if (wrangler.assets?.run_worker_first !== true)
  throw new Error('wrangler.jsonc: assets.run_worker_first must be true');
const source = await readFile(join(ROOT, 'worker/index.js'), 'utf8');
if (!/const PUBLIC_HOSTS = new Set\(\[\]\);/.test(source))
  throw new Error('worker/index.js: PUBLIC_HOSTS must be empty');

for (const name of ['signed-out', 'signed-in']) {
  const dir = join(DIR, name);
  await mkdir(dir, { recursive: true });
  const config = {
    ...wrangler,
    name: `check-${name}`,
    main: '../../../worker/index.js',
    assets: { ...wrangler.assets, directory: '../../../dist' },
  };
  delete config.routes; // no custom domain: each request's Host header is used as-is
  await writeFile(join(dir, 'wrangler.json'), JSON.stringify(config, null, 2));
  if (name === 'signed-in') await writeFile(join(dir, '.dev.vars'), 'DEV_EMAIL="you@overyondr.com"\n');
  else await rm(join(dir, '.dev.vars'), { force: true });
}

function startWorker(name, port) {
  const child = spawn(
    'npx',
    [
      'wrangler',
      'dev',
      '--config',
      join(DIR, name, 'wrangler.json'),
      '--port',
      String(port),
      '--ip',
      '127.0.0.1',
      '--inspector-port',
      String(port + 100),
      '--persist-to',
      join(DIR, name, 'state'),
    ],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true },
  );
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  return { child, port, log: () => log };
}

function get(port, host, path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, method, headers: { host } }, (res) => {
      let body = '';
      res.setEncoding('latin1');
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function ready(w) {
  for (let i = 0; i < 120; i++) {
    try {
      await get(w.port, 'localhost', '/robots.txt');
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`wrangler dev on :${w.port} did not start:\n${w.log()}`);
}

const problems = [];
let passed = 0;
async function expect(w, host, path, label, test, method = 'GET') {
  const res = await get(w.port, host, path, method);
  const why = test(res);
  if (why === true) passed++;
  else
    problems.push(
      `${label}: ${method} ${host}${path} -> ${res.status} ${res.headers.location ?? ''} (${why})`,
    );
  return res;
}
const LOGIN = /^https:\/\/auth\.overyondrdev\.com\/login\?return=/;
const WIDGET =
  '<script src="https://feedback.overyondrdev.com/widget.js" data-project="v3" data-toolbar="website" defer></script>';
const signIn = (r) => (r.status === 302 && LOGIN.test(r.headers.location) ? true : 'expected 302 to sign-in');

const FONT = '/fonts/205tf-exposure-20-61ae5f52.woff2';
await writeFile(join(DIR, 'signed-in', 'stand-in.bin'), 'not a font');
execFileSync(
  'npx',
  [
    'wrangler',
    'r2',
    'object',
    'put',
    `yondr-v1-licensed-fonts${FONT}`,
    '--local',
    '--config',
    join(DIR, 'signed-in', 'wrangler.json'),
    '--persist-to',
    join(DIR, 'signed-in', 'state'),
    '--file',
    join(DIR, 'signed-in', 'stand-in.bin'),
  ],
  { cwd: ROOT, stdio: 'ignore' },
);

const out = startWorker('signed-out', 8811);
const inn = startWorker('signed-in', 8812);
try {
  await Promise.all([ready(out), ready(inn)]);

  // Signed out: private everywhere, static files included.
  for (const host of ['v3.overyondrdev.com', 'localhost', 'www.overyondr.com', 'example.com'])
    for (const path of [
      '/',
      '/about/',
      '/robots.txt',
      '/favicon.svg',
      '/files/forbes-yondr.pdf',
      '/nope',
      FONT,
      '/yondr-type.css',
    ])
      await expect(out, host, path, 'signed out', signIn);
  await expect(
    out,
    'v3.overyondrdev.com',
    '/',
    'signed out, POST',
    (r) => (r.status === 401 && /json/.test(r.headers['content-type']) ? true : 'expected 401 JSON'),
    'POST',
  );
  await expect(out, 'v3.overyondrdev.com', '/', 'signed out, noindex', (r) =>
    r.headers['x-robots-tag'] === 'noindex' ? true : 'no X-Robots-Tag: noindex on the sign-in redirect',
  );
  await expect(out, 'v3.overyondrdev.com', '/', 'signed out, return URL', (r) =>
    decodeURIComponent(r.headers.location || '').includes('v3.overyondrdev.com/') ? true : 'return URL lost',
  );

  // DEV_EMAIL is honoured on localhost only.
  await expect(inn, 'v3.overyondrdev.com', '/', 'DEV_EMAIL on the dev host', signIn);

  // Signed in (localhost): noindex everywhere, widget on HTML only.
  await expect(inn, 'localhost', '/', 'home', (r) =>
    r.status !== 200
      ? 'expected 200'
      : r.headers['x-robots-tag'] !== 'noindex'
        ? 'no X-Robots-Tag: noindex'
        : !r.body.includes(WIDGET)
          ? 'no feedback widget (data-project="v3")'
          : r.headers['x-content-type-options'] !== 'nosniff'
            ? '_headers not applied'
            : true,
  );
  for (const path of ['/robots.txt', '/favicon.svg', '/files/forbes-yondr.pdf'])
    await expect(inn, 'localhost', path, 'static file', (r) =>
      r.status !== 200
        ? 'expected 200'
        : r.headers['x-robots-tag'] !== 'noindex'
          ? 'no X-Robots-Tag: noindex'
          : r.body.includes('widget.js')
            ? 'widget added to a non-HTML file'
            : true,
    );
  await expect(inn, 'localhost', '/robots.txt', 'robots.txt', (r) =>
    /Disallow: \/\s*$/m.test(r.body) ? true : 'robots.txt should disallow everything',
  );
  await expect(inn, 'localhost', '/about/', 'trailing slash', (r) =>
    r.status === 301 && r.headers.location === '/about' ? true : 'expected 301 to /about',
  );
  await expect(inn, 'localhost', '//evil.example/', 'no open redirect', (r) =>
    r.status === 301 && r.headers.location === '/evil.example' ? true : 'expected 301 to /evil.example',
  );
  await expect(inn, 'localhost', '/nope', '404', (r) =>
    r.status === 404 && r.body.includes('Not here, now.') && r.body.includes(WIDGET)
      ? true
      : 'expected the 404 page (status 404, with the widget)',
  );
  // The brand fonts, signed in.
  await expect(inn, 'localhost', FONT, 'brand font', (r) =>
    r.status !== 200
      ? 'expected 200'
      : r.headers['content-type'] !== 'font/woff2'
        ? 'expected font/woff2'
        : r.headers['access-control-allow-origin']
          ? 'has a CORS header'
          : r.headers['cross-origin-resource-policy'] !== 'same-origin'
            ? 'expected Cross-Origin-Resource-Policy: same-origin'
            : !/^private,.*immutable/.test(r.headers['cache-control'] ?? '')
              ? 'expected private, immutable caching'
              : true,
  );
  await expect(inn, 'localhost', '/fonts/205tf-unknown.woff2', 'unknown font', (r) =>
    r.status === 404 ? true : 'expected 404',
  );
  await expect(inn, 'localhost', '/yondr-type.css', 'brand stylesheet', (r) =>
    r.status === 200 && /text\/css/.test(r.headers['content-type'] ?? '') ? true : 'expected 200 text/css',
  );
  const css = (await get(inn.port, 'localhost', '/')).body.match(/\/_astro\/[^"]+\.css/)?.[0];
  if (css)
    await expect(inn, 'localhost', css, 'hashed asset cache', (r) =>
      /immutable/.test(r.headers['cache-control'] ?? '') ? true : 'expected immutable Cache-Control',
    );

  console.log(`Worker checks: ${passed} passed, ${problems.length} failed.`);
} finally {
  // npx starts wrangler (and workerd) as children: stop the whole process group.
  for (const w of [out, inn]) {
    try {
      process.kill(-w.child.pid, 'SIGTERM');
    } catch {}
  }
  await rm(join(DIR, 'signed-in', '.dev.vars'), { force: true });
}

if (problems.length) {
  console.error('\n' + problems.map((p) => '  x ' + p).join('\n'));
  process.exit(1);
}
console.log(
  'OK: private when signed out (every host, static files too); signed in: noindex, widget v3, headers, brand fonts.',
);
