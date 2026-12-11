// The V3 Worker: every request runs through here first (wrangler.jsonc: assets.run_worker_first = true), then the
// built Astro site in dist/ is served through the ASSETS binding. Modelled on V2's worker/index.js.
//
//   1. Sign-in: every request, static files included, needs a Yondr Google sign-in (the shared `yondr_session`
//      cookie, checked with ./yondr-session.js, a byte-identical copy of overyondr-website-v1 auth/src/session.js).
//      Cloudflare Access is set to Bypass for overyondrdev.com, so this check is the only thing keeping V3 private.
//      Signed out: GET/HEAD -> 302 to the sign-in page; anything else -> 401 JSON (both noindex on dev hosts).
//   2. Headers from public/_headers (Cloudflare does not apply that file to responses a Worker returns).
//   3. A 301 for trailing slashes (/about/ -> /about).
//   4. On the dev domain (and localhost): X-Robots-Tag: noindex on every response, and the feedback widget script
//      before </body> on HTML pages. Never on any other host.
//   After the sign-in check: the brand fonts at /fonts/* (Exposure and Milling, 205TF) from the private R2 bucket
//   (binding YONDR_FONTS) with ./yondr-fonts.js, an unchanged copy of overyondr-website-v1 scripts/shared/fonts.js;
//   only to a signed-in person (handbook 13 "Brand type").
import { yondrUser, loginUrl } from './yondr-session.js';
import { serveFont } from './yondr-fonts.js';
import headersText from '../public/_headers';

// Hosts that are public (no sign-in). V3 is a design concept: this stays empty. Everything else, including any host
// added by mistake, needs a Yondr sign-in.
const PUBLIC_HOSTS = new Set([]);

const DEV_HOST = /(^|\.)overyondrdev\.com$|^(localhost|127\.0\.0\.1)$/;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)$/;
const WIDGET =
  '<script src="https://feedback.overyondrdev.com/widget.js" data-project="v3" data-toolbar="website" defer></script>';

// ---------------------------------------------------------------- _headers
// A URL pattern line, then indented "Name: value" lines. `*` matches anything, `:name` one path segment.
const HEADER_RULES = [];
for (const line of headersText.split('\n')) {
  if (!line.trim() || line.trim().startsWith('#')) continue;
  if (/^\s/.test(line)) {
    const i = line.indexOf(':');
    const rule = HEADER_RULES[HEADER_RULES.length - 1];
    if (rule && i > 0) rule.set.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
  } else {
    const pattern = line.trim();
    const esc = pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '(.*)')
      .replace(/:[A-Za-z]\w*/g, '[^/.]+');
    HEADER_RULES.push({ regex: new RegExp('^' + esc + '$'), set: [] });
  }
}

function applyHeaders(res, url) {
  for (const rule of HEADER_RULES)
    if (rule.regex.test(url.pathname)) for (const [k, v] of rule.set) res.headers.set(k, v);
}

// ---------------------------------------------------------------- sign-in
async function currentUser(request, env, url) {
  // DEV_EMAIL is set only in a local .dev.vars file and only honoured on localhost, never on a deployed host.
  if (env.DEV_EMAIL && LOCAL_HOST.test(url.hostname)) return { email: String(env.DEV_EMAIL).toLowerCase() };
  return yondrUser(request, env).catch(() => null);
}

function signInRequired(request) {
  if (request.method === 'GET' || request.method === 'HEAD')
    return new Response(null, {
      status: 302,
      headers: { location: loginUrl(request), 'cache-control': 'no-store' },
    });
  return new Response(JSON.stringify({ error: 'Please sign in with your Yondr Google account.' }), {
    status: 401,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

// ---------------------------------------------------------------- Worker
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const dev = DEV_HOST.test(url.hostname);

    const user = await currentUser(request, env, url);
    if (!PUBLIC_HOSTS.has(url.hostname) && !user) {
      const res = signInRequired(request);
      // The sign-in redirect is a response from this host too: keep crawlers off it.
      if (dev) res.headers.set('X-Robots-Tag', 'noindex');
      return res;
    }

    // The brand fonts: signed in only, never on a public page. Anything else under /fonts/ is a 404.
    if (url.pathname.startsWith('/fonts/')) {
      const font = await serveFont(request, env, { signedIn: !!user });
      if (font) return font;
      return new Response('Not found', {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' },
      });
    }

    // /about/ -> /about as a 301. Leading slashes are collapsed too, so the Location is always a path on this host.
    if (url.pathname.length > 1 && url.pathname.endsWith('/'))
      return new Response(null, {
        status: 301,
        headers: { location: '/' + url.pathname.replace(/^\/+|\/+$/g, '') + url.search },
      });

    // not_found_handling (404 page) is applied by the ASSETS binding.
    let res = await env.ASSETS.fetch(request);
    res = new Response(res.body, res);
    applyHeaders(res, url);
    if (!dev) return res;

    res.headers.set('X-Robots-Tag', 'noindex');
    if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
    return new HTMLRewriter()
      .on('body', {
        element(el) {
          el.append(WIDGET, { html: true });
        },
      })
      .transform(res);
  },
};
