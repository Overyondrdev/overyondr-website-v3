// V3 motion and interaction. Plain TypeScript, no libraries: IntersectionObserver, the Web Animations API, CSS
// scroll-driven animations (in global.css) and pointer events. Every effect respects prefers-reduced-motion; the
// page is complete and usable without any of it.
declare global {
  interface Window {
    __v3motion?: boolean;
  }
}
window.__v3motion = true;

const root = document.documentElement;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const scrollDriven = CSS.supports('animation-timeline: view()');
const calm = () => reduce.matches;
const $ = <T extends Element = HTMLElement>(sel: string, el: ParentNode = document) =>
  el.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, el: ParentNode = document) => [
  ...el.querySelectorAll<T>(sel),
];

// ------------------------------------------------------------------ reveals, split headlines, odometers
// Elements reveal once, when 15 % of them is on screen. After the reveal the attribute is removed so the element's
// own hover transitions apply without the reveal's stagger delay.
const revealIO = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement;
      el.classList.add('is-in');
      revealIO.unobserve(el);
      if (el.hasAttribute('data-reveal')) {
        const stagger = Number(getComputedStyle(el).getPropertyValue('--stagger')) || 0;
        setTimeout(() => el.removeAttribute('data-reveal'), 1300 + stagger * 90);
      }
    }
  },
  { threshold: 0.15, rootMargin: '0px 0px -5% 0px' },
);
$$('[data-reveal], [data-split], [data-odo]').forEach((el) => revealIO.observe(el));

// ------------------------------------------------------------------ hero headline (letters rise after fonts load)
const kinetic = $('[data-kinetic]');
if (kinetic) {
  const go = () => kinetic.classList.add('is-ready');
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]).then(go);
}

// ------------------------------------------------------------------ nav: condense, hide on scroll down, menu
const navEl = $('[data-nav]');
const menu = $('[data-menu]');
const toggle = $<HTMLButtonElement>('[data-menu-toggle]');
let lastY = window.scrollY;
let ticking = false;
function onScrollNav() {
  ticking = false;
  if (!navEl) return;
  const y = window.scrollY;
  navEl.classList.toggle('is-scrolled', y > 40);
  const menuOpen = toggle?.getAttribute('aria-expanded') === 'true';
  const goingDown = y > lastY + 4;
  const goingUp = y < lastY - 4;
  if (!menuOpen && !navEl.contains(document.activeElement)) {
    if (goingDown && y > 420) navEl.classList.add('is-hidden');
    else if (goingUp || y < 420) navEl.classList.remove('is-hidden');
  }
  lastY = y;
}
window.addEventListener(
  'scroll',
  () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScrollNav);
    }
  },
  { passive: true },
);
onScrollNav();
navEl?.addEventListener('focusin', () => navEl.classList.remove('is-hidden'));

function setMenu(open: boolean, focusToggle = false) {
  if (!toggle || !menu) return;
  toggle.setAttribute('aria-expanded', String(open));
  menu.classList.toggle('is-open', open);
  if (open) navEl?.classList.remove('is-hidden');
  if (!open && focusToggle) toggle.focus();
}
toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu?.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a[href^="#"]:not([data-soon])')) setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') setMenu(false, true);
});
document.addEventListener('click', (e) => {
  if (toggle?.getAttribute('aria-expanded') === 'true' && !navEl?.contains(e.target as Node)) setMenu(false);
});

// Current section in the nav (aria-current="location"): whichever section crosses the middle of the screen; sections
// without a nav link (hero, stats, CTA) clear it.
const navLinks = $$<HTMLAnchorElement>('.menu a[href^="#"]:not([data-soon]):not(.btn)');
const sectionIO = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      for (const a of navLinks) {
        if (a.getAttribute('href') === `#${e.target.id}`) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    }
  },
  { rootMargin: '-45% 0px -50% 0px' },
);
$$('main > section').forEach((s) => sectionIO.observe(s));

// ------------------------------------------------------------------ cycling photo sets: lazy frames
// Later frames of a cycling set are rendered with data-srcset/data-src (Photo.astro `defer`), so nothing is fetched
// before the page's own first photos. `hydrate` gives a frame its real sources; `ready` says whether it has loaded.
function hydrate(pic: Element) {
  for (const el of pic.querySelectorAll<HTMLSourceElement | HTMLImageElement>('[data-srcset]')) {
    el.srcset = el.dataset.srcset!;
    el.removeAttribute('data-srcset');
  }
  const img = pic.querySelector('img');
  if (img?.dataset.src) {
    img.loading = 'eager';
    img.src = img.dataset.src;
    img.removeAttribute('data-src');
  }
}
const ready = (pic: Element) => {
  const img = pic.querySelector('img');
  return !!img && !img.dataset.src && img.complete && img.naturalWidth > 0;
};
// Nothing extra loads before the page has (the `load` event), and then only when the browser is idle.
const afterLoad = new Promise<void>((resolve) => {
  const idle = () =>
    'requestIdleCallback' in window
      ? requestIdleCallback(() => resolve(), { timeout: 2000 })
      : setTimeout(resolve, 200);
  if (document.readyState === 'complete') idle();
  else window.addEventListener('load', idle, { once: true });
});
function setCurrent(shots: Element[], k: number) {
  shots.forEach((f, j) => {
    f.classList.toggle('is-current', j === k);
    if (j === k) f.removeAttribute('aria-hidden');
    else f.setAttribute('aria-hidden', 'true');
  });
}

// ------------------------------------------------------------------ hero carousel
// Photo and text change as one unit, on one timeline, whatever starts the change (the timer, Previous/Next, the arrow
// keys): the new photo is decoded first; then the old text fades out and up while the new photo fades in on top of
// the old one; the copy, label and counter swap while the text is invisible; once the new photo is fully in place the
// new text rises in. So text is only ever readable over its own photo (and the scrim the contrast was measured
// with). The push-in restarts with each photo and the countdown bar resets as the change starts. Input during a
// change is queued to the latest target, so it always settles on a matching pair. Reduced motion: no autoplay and
// no animation; Previous/Next swap photo and text in the same frame.
const hero = $('[data-hero]');
if (hero) {
  const slides = $$('[data-slide]', hero);
  const copies = $$('[data-copy]', hero);
  const label = $('[data-label]', hero)!;
  const counter = $('[data-counter]', hero)!;
  const timer = $('[data-timer]', hero)!;
  const textBlock = $('[data-slide-text]', hero)!;
  const announcer = $('[data-announce]', hero)!;
  const play = $<HTMLButtonElement>('[data-play]', hero)!;
  const DURATION = 6000;
  // The change, in ms: text out 0–240, photo in 100–500, text in 500–860.
  const T = { out: 240, photoDelay: 100, photo: 400, in: 360 };
  const EASE_IN = 'cubic-bezier(0.4, 0, 1, 1)';
  const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
  const DECODE_WAIT = 1200; // longest wait for a photo to decode before changing anyway
  const texts = [textBlock, label, counter];
  const labels = copies.map((c) => (c.getAttribute('aria-label') || '').replace(/^\d+ of \d+: /, ''));
  // Slides with several frames (Entertainment) show the next frame each time they come round; with reduced
  // motion they keep their first photo. The next frame loads after the page has, so it's ready when it's needed.
  const frameSets = slides.map((sl) => $$('.shot', sl));
  const frameAt = slides.map(() => 0);
  const preloadNext = (n: number) => {
    const set = frameSets[n];
    if (set.length > 1 && !calm()) afterLoad.then(() => hydrate(set[(frameAt[n] + 1) % set.length]));
  };
  slides.forEach((_, n) => preloadNext(n));

  // Resolves true once the frame's photo is decoded (ready to paint in one frame), false after `ms` or on an error.
  function decoded(pic: Element, ms: number) {
    const img = pic.querySelector('img');
    if (!img) return Promise.resolve(false);
    if (img.loading === 'lazy') img.loading = 'eager';
    return Promise.race([
      img.decode().then(
        () => true,
        () => false,
      ),
      new Promise<boolean>((r) => setTimeout(() => r(false), Math.max(0, ms))),
    ]);
  }
  // Picks the photo slide n will show (its next frame, while the slide is hidden) and waits until it is decoded. If
  // the next frame isn't ready in time, the slide keeps the frame it showed last time.
  async function prepare(n: number) {
    const until = performance.now() + DECODE_WAIT;
    const set = frameSets[n];
    if (set.length > 1 && !calm()) {
      const k = (frameAt[n] + 1) % set.length;
      hydrate(set[k]);
      if (await decoded(set[k], until - performance.now())) {
        frameAt[n] = k;
        setCurrent(set, k);
        preloadNext(n);
        return;
      }
    }
    await decoded(set[frameAt[n]], until - performance.now());
  }
  // Decode the photo the next slide will show ahead of time, so the timer's change doesn't wait for it.
  function warm(n: number) {
    afterLoad.then(() => {
      const set = frameSets[n];
      const k = set.length > 1 && !calm() ? (frameAt[n] + 1) % set.length : frameAt[n];
      if (k !== frameAt[n]) hydrate(set[k]);
      void decoded(set[k], 0);
    });
  }

  let i = 0; // the slide on screen
  let target = 0; // the slide we are on or heading to
  let busy = false;
  let pending: { n: number; announce: boolean } | null = null;
  let userPaused = calm(); // reduced motion: photos don't advance on their own
  let hovered = false;
  let visible = true;
  let timerAnim: Animation | null = null;

  const running = () => !userPaused && !hovered && visible && !document.hidden;
  const wrap = (n: number) => (n + slides.length) % slides.length;

  // The text half of the swap: copy, label, counter (and the announcement, for a change the user asked for).
  function swapText(n: number, announce: boolean) {
    copies.forEach((c, k) => {
      c.classList.toggle('is-active', k === n);
      c.toggleAttribute('inert', k !== n);
    });
    label.textContent = labels[n];
    counter.textContent = `${n + 1} / ${slides.length}`;
    if (announce) announcer.textContent = `${n + 1} of ${slides.length}: ${labels[n]}`;
  }

  async function change(n: number, announce: boolean) {
    const from = slides[i];
    const to = slides[n];
    if (calm()) {
      from.classList.remove('is-active');
      to.classList.add('is-active');
      swapText(n, announce);
      i = n;
      return;
    }
    const outs = texts.map((el) =>
      el.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(-10px)' },
        ],
        { duration: T.out, easing: EASE_IN, fill: 'forwards' },
      ),
    );
    from.classList.replace('is-active', 'is-leaving'); // stays opaque (and keeps pushing in) under the new photo
    to.classList.add('is-active', 'is-entering'); // the push-in starts from the beginning
    const photo = to.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: T.photo,
      delay: T.photoDelay,
      easing: EASE_IN_OUT,
      fill: 'backwards',
    });
    await Promise.all(outs.map((a) => a.finished));
    swapText(n, announce); // nothing of the text is visible now
    await photo.finished;
    from.classList.remove('is-leaving');
    to.classList.remove('is-entering');
    i = n;
    const ins = texts.map((el) =>
      el.animate(
        [
          { opacity: 0, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: T.in, easing: EASE_OUT },
      ),
    );
    outs.forEach((a) => a.cancel());
    await Promise.all(ins.map((a) => a.finished));
  }

  // The one entry point for every change. A request during a change becomes the next target (the latest wins).
  async function go(n: number, announce: boolean) {
    n = wrap(n);
    target = n;
    if (busy) {
      pending = { n, announce: announce || !!pending?.announce };
      return;
    }
    if (n === i) return;
    busy = true;
    hero!.classList.add('is-changing');
    timerAnim?.cancel(); // the countdown bar resets as the change starts
    timerAnim = null;
    try {
      await prepare(n);
      await change(n, announce);
    } finally {
      busy = false;
      hero!.classList.remove('is-changing');
    }
    const next = pending;
    pending = null;
    if (next && next.n !== i) return go(next.n, next.announce);
    target = i;
    restartTimer();
    warm(wrap(i + 1));
  }

  function restartTimer() {
    timerAnim?.cancel();
    timerAnim = timer.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
      duration: DURATION,
      easing: 'linear',
      fill: 'forwards',
    });
    timerAnim.onfinish = () => go(i + 1, false);
    sync();
  }

  function sync() {
    hero!.classList.toggle('is-paused', !running());
    const paused = userPaused;
    play.setAttribute('aria-label', paused ? 'Play the photos' : 'Pause the photos');
    $('[data-icon="pause"]', play)!.toggleAttribute('hidden', paused);
    $('[data-icon="play"]', play)!.toggleAttribute('hidden', !paused);
    timer.style.visibility = paused ? 'hidden' : '';
    if (!timerAnim) return;
    if (running()) timerAnim.play();
    else timerAnim.pause();
  }

  copies.forEach((c, k) => c.toggleAttribute('inert', k !== 0));
  $('[data-next]', hero)!.addEventListener('click', () => go(target + 1, true));
  $('[data-prev]', hero)!.addEventListener('click', () => go(target - 1, true));
  play.addEventListener('click', () => {
    userPaused = !userPaused;
    sync();
  });
  hero.addEventListener('pointerenter', () => ((hovered = true), sync()));
  hero.addEventListener('pointerleave', () => ((hovered = false), sync()));
  hero.addEventListener('focusin', () => ((hovered = true), sync()));
  hero.addEventListener('focusout', (e) => {
    if (!hero.contains(e.relatedTarget as Node)) ((hovered = false), sync());
  });
  hero.addEventListener('keydown', (e) => {
    if (!(e.target as HTMLElement).closest('.hero-controls')) return;
    if (e.key === 'ArrowRight') go(target + 1, true);
    if (e.key === 'ArrowLeft') go(target - 1, true);
  });
  new IntersectionObserver(([e]) => ((visible = e.isIntersecting), sync()), { threshold: 0.2 }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', () => {
    if (calm()) userPaused = true;
    sync();
  });
  restartTimer();
  warm(1);
}

// ------------------------------------------------------------------ cycling card photos (Entertainment card)
// A slow cross-fade through the card's photos: 6 s each. It pauses on hover and focus, off screen, in a background
// tab and with its own pause button (it runs for more than 5 s). Reduced motion: the first photo, no button.
$$('[data-cycle]').forEach((frame) => {
  const card = frame.closest<HTMLElement>('article') ?? frame;
  const shots = $$('.shot', frame);
  const btn = $<HTMLButtonElement>('[data-cycle-toggle]', frame);
  if (shots.length < 2 || !btn) return;
  const INTERVAL = 6000;
  const FADE = 1600;
  const what = (btn.getAttribute('aria-label') || '').replace(/^Pause /, '');
  let k = 0;
  let elapsed = 0;
  let last = performance.now();
  let userPaused = false;
  let held = false; // pointer over the card or focus inside it
  let visible = false;
  let started = false;
  const running = () => started && !calm() && !userPaused && !held && visible && !document.hidden;

  const label = () => {
    btn.setAttribute('aria-label', `${userPaused ? 'Play' : 'Pause'} ${what}`);
    $('[data-icon="pause"]', btn)!.toggleAttribute('hidden', userPaused);
    $('[data-icon="play"]', btn)!.toggleAttribute('hidden', !userPaused);
  };
  const preload = () => !calm() && afterLoad.then(() => hydrate(shots[(k + 1) % shots.length]));
  function advance() {
    const n = (k + 1) % shots.length;
    if (!ready(shots[n])) return void hydrate(shots[n]); // try again on the next tick
    const old = shots[k];
    old.classList.add('was-current');
    setCurrent(shots, n);
    setTimeout(() => old.classList.remove('was-current'), FADE + 100);
    k = n;
    elapsed = 0;
    preload();
  }
  // Starts once the card has been on screen and its first photo has loaded.
  const start = () => {
    if (started) return;
    started = true;
    last = performance.now();
    preload();
  };
  const first = shots[0].querySelector('img')!;
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible && !started) {
        if (first.complete && first.naturalWidth) start();
        else first.addEventListener('load', start, { once: true });
      }
    },
    { threshold: 0.3 },
  ).observe(frame);
  setInterval(() => {
    const now = performance.now();
    if (running()) elapsed += now - last;
    last = now;
    if (elapsed >= INTERVAL) advance();
  }, 250);

  card.addEventListener('pointerenter', () => (held = true));
  card.addEventListener('pointerleave', () => (held = card.contains(document.activeElement)));
  card.addEventListener('focusin', () => (held = true));
  card.addEventListener('focusout', (e) => {
    if (!card.contains(e.relatedTarget as Node)) held = card.matches(':hover');
  });
  btn.addEventListener('click', () => {
    userPaused = !userPaused;
    label();
  });
  const motionPref = () => (btn.hidden = calm());
  reduce.addEventListener('change', motionPref);
  motionPref();
  label();
});

// ------------------------------------------------------------------ news ticker (speeds up with scroll velocity)
const ticker = $('[data-ticker]');
const track = $('[data-track]');
const tickerBtn = $<HTMLButtonElement>('[data-ticker-toggle]');
if (ticker && track && tickerBtn) {
  let anim: Animation | null = null;
  let userPaused = false;
  let hover = false;
  let boost = 0;
  let lastScroll = window.scrollY;
  let lastT = performance.now();

  const start = () => {
    if (anim || calm()) return;
    ticker.classList.remove('is-static');
    anim = track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], {
      duration: 40000,
      iterations: Infinity,
    });
    apply();
  };
  const stop = () => {
    anim?.cancel();
    anim = null;
    ticker.classList.add('is-static');
  };
  const apply = () => {
    if (!anim) return;
    if (userPaused || hover) anim.pause();
    else anim.play();
    tickerBtn.setAttribute('aria-pressed', String(userPaused));
    $('[data-ticker-label]', tickerBtn)!.textContent = userPaused ? 'Play' : 'Pause';
  };
  ticker.addEventListener('pointerenter', () => ((hover = true), apply()));
  ticker.addEventListener('pointerleave', () => ((hover = false), apply()));
  tickerBtn.addEventListener('click', () => {
    userPaused = !userPaused;
    apply();
  });
  window.addEventListener(
    'scroll',
    () => {
      const now = performance.now();
      const v = Math.abs(window.scrollY - lastScroll) / Math.max(16, now - lastT); // px per ms
      lastScroll = window.scrollY;
      lastT = now;
      boost = Math.min(4, boost + v * 1.5);
    },
    { passive: true },
  );
  const loop = () => {
    boost *= 0.92;
    if (anim && anim.playState === 'running') anim.playbackRate = 1 + boost;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (calm()) {
    stop();
    tickerBtn.hidden = true;
  } else start();
  reduce.addEventListener('change', () => {
    if (calm()) {
      stop();
      tickerBtn.hidden = true;
    } else {
      tickerBtn.hidden = false;
      start();
    }
  });
}

// ------------------------------------------------------------------ pointer: spotlight + magnetic buttons
if (finePointer.matches) {
  $$('[data-spot]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });
  $$('[data-magnet]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      if (calm()) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      el.style.setProperty('--magnet-x', `${(x * 6).toFixed(1)}px`);
      el.style.setProperty('--magnet-y', `${(y * 4).toFixed(1)}px`);
    });
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--magnet-x', '0px');
      el.style.setProperty('--magnet-y', '0px');
    });
  });
}

// ------------------------------------------------------------------ scroll-driven fallback (parallax only)
// Browsers with CSS scroll timelines do this in global.css, off the main thread. Elsewhere: a light rAF parallax on
// the space-card photos; the film strip stays a sideways-scrollable row.
const pan = $('.film .pan');
if (scrollDriven && pan) pan.removeAttribute('tabindex');
if (!scrollDriven) {
  const frames = $$('.space-card .frame picture');
  let queued = false;
  const update = () => {
    queued = false;
    if (calm()) return frames.forEach((f) => (f.style.transform = ''));
    const vh = window.innerHeight;
    for (const f of frames) {
      const r = f.parentElement!.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2); // -1 .. 1
      f.style.transform = `translate3d(0, ${(-p * 9).toFixed(2)}%, 0)`;
    }
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  update();
}

// ------------------------------------------------------------------ smooth in-page links
// Only for link clicks (CSS scroll-behavior would also smooth every scripted scrollTo). Focus moves to the target so
// keyboard and screen-reader users land where they asked to go.
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]:not([data-soon])');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const id = a.getAttribute('href')!.slice(1);
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  history.pushState(null, '', `#${id}`);
});

// ------------------------------------------------------------------ links the design leaves without a page
const toast = $('[data-toast]');
let toastTimer = 0;
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-soon]');
  if (!a || !toast) return;
  e.preventDefault();
  toast.textContent = `“${a.dataset.soon}” isn’t part of the V3 concept yet: this page has the home page only.`;
  toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-on'), 4200);
});

root.classList.add('motion-ready');
export {};
