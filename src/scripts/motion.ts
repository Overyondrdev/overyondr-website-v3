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

// ------------------------------------------------------------------ hero carousel
const hero = $('[data-hero]');
if (hero) {
  const slides = $$('[data-slide]', hero);
  const copies = $$('[data-copy]', hero);
  const label = $('[data-label]', hero)!;
  const counter = $('[data-counter]', hero)!;
  const timer = $('[data-timer]', hero)!;
  const live = $('[data-slide-text]', hero)!;
  const play = $<HTMLButtonElement>('[data-play]', hero)!;
  const DURATION = 6000;
  const labels = copies.map((c) => (c.getAttribute('aria-label') || '').replace(/^\d+ of \d+: /, ''));
  let i = 0;
  let userPaused = calm(); // reduced motion: photos don't advance on their own
  let hovered = false;
  let visible = true;
  let timerAnim: Animation | null = null;

  const running = () => !userPaused && !hovered && visible && !document.hidden;

  function show(n: number, announce: boolean) {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('is-active', k === i));
    copies.forEach((c, k) => {
      c.classList.toggle('is-active', k === i);
      c.toggleAttribute('inert', k !== i);
    });
    label.textContent = labels[i];
    counter.textContent = `${i + 1} / ${slides.length}`;
    live.setAttribute('aria-live', announce ? 'polite' : 'off');
    restartTimer();
  }

  function restartTimer() {
    timerAnim?.cancel();
    timerAnim = timer.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
      duration: DURATION,
      easing: 'linear',
      fill: 'forwards',
    });
    timerAnim.onfinish = () => show(i + 1, false);
    sync();
  }

  function sync() {
    if (!timerAnim) return;
    if (running()) timerAnim.play();
    else timerAnim.pause();
    hero!.classList.toggle('is-paused', !running());
    const paused = userPaused;
    play.setAttribute('aria-label', paused ? 'Play the photos' : 'Pause the photos');
    $('[data-icon="pause"]', play)!.toggleAttribute('hidden', paused);
    $('[data-icon="play"]', play)!.toggleAttribute('hidden', !paused);
    timer.style.visibility = paused ? 'hidden' : '';
  }

  copies.forEach((c, k) => c.toggleAttribute('inert', k !== 0));
  $('[data-next]', hero)!.addEventListener('click', () => show(i + 1, true));
  $('[data-prev]', hero)!.addEventListener('click', () => show(i - 1, true));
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
    if (e.key === 'ArrowRight') show(i + 1, true);
    if (e.key === 'ArrowLeft') show(i - 1, true);
  });
  new IntersectionObserver(([e]) => ((visible = e.isIntersecting), sync()), { threshold: 0.2 }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', () => {
    if (calm()) userPaused = true;
    sync();
  });
  restartTimer();
}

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
