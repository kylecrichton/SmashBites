/* Smash Bites landing: one rAF loop runs the page (Lenis advances first, then every pinned section
   reads its own progress and writes styles directly). No other scroll library. */
(() => {
  'use strict';
  const { MENU, AREA } = window.SB;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ── math ── */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const range = (v, a, b) => clamp((v - a) / (b - a));
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - (1 - t) ** 3;

  /* ── reveals first, so a later error can never leave the page hidden ── */
  (function reveals() {
    const els = $$('[data-reveal]');
    if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('is-in'));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach((e) => io.observe(e));
  })();

  /* ── engine ── */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const subs = [];
  let lenis = null;
  const root = document.documentElement;
  let simple = false;
  try { const v = localStorage.getItem('sb-simple'); simple = v === null ? reduced : v === '1'; } catch (e) { simple = reduced; }
  const makeLenis = () => { if (!lenis && !simple && !reduced && window.Lenis) lenis = new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 }); };
  makeLenis();
  root.classList.toggle('simple', simple);
  const resets = [];
  const loop = (t) => { lenis && lenis.raf(t); for (const fn of subs) fn(t); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  function pinProgress(el) {
    const r = el.getBoundingClientRect();
    return { p: clamp(-r.top / Math.max(1, r.height - innerHeight)), r };
  }
  /** Run render(p) for one pinned section, only while on screen and only when something changed. */
  function drive(section, render, rest) {
    let last = -1, lastW = 0, lastH = 0;
    resets.push(() => { last = -1; });
    subs.push(() => {
      let { p, r } = pinProgress(section);
      if (simple) p = rest === undefined ? 1 : rest; // simple scroll: sit at the finished frame
      if (r.bottom < -50 || r.top > innerHeight + 50) return;
      if (Math.abs(p - last) < 5e-5 && innerWidth === lastW && innerHeight === lastH) return;
      last = p; lastW = innerWidth; lastH = innerHeight;
      render(p);
    });
  }
  const goTo = (target, offset = 0) => {
    if (simple) scrollTo({ top: target.getBoundingClientRect().top + scrollY + offset, behavior: reduced ? 'auto' : 'smooth' });
    else if (lenis) lenis.scrollTo(target, { offset, duration: 1.5 });
    else target.scrollIntoView();
  };

  /* ── nav, mobile sheet, dock ── */
  const nav = $('#nav'), toggle = $('#navToggle'), sheet = $('#sheet'), dock = $('#dock');
  const setSheet = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    sheet.hidden = !open;
    open ? lenis && lenis.stop() : lenis && lenis.start();
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  toggle.addEventListener('click', () => setSheet(sheet.hidden));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) setSheet(false); });
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const t = id.length > 1 ? $(id) : null;
    if (id === '#top') { e.preventDefault(); sheet.hidden || setSheet(false); return lenis ? lenis.scrollTo(0, { duration: 1.5 }) : scrollTo(0, 0); }
    if (!t) return;
    e.preventDefault();
    if (!sheet.hidden) setSheet(false);
    const pinned = t.classList.contains('stage');
    // Pinned stages are anchored at their top; ordinary sections sit under the fixed nav.
    requestAnimationFrame(() => goTo(t, pinned ? 0 : -60));
  }));
  let bookSeen = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => es.forEach((e) => (bookSeen = e.isIntersecting)), { threshold: 0.12 })
      .observe($('#book'));
  }
  subs.push(() => {
    nav.classList.toggle('is-stuck', scrollY > 24);
    dock.classList.toggle('is-on', scrollY > innerHeight * (innerWidth < 768 ? 0.5 : 1.2) && !bookSeen);
  });

  /* ── HERO: the SB comes apart, the food flies out of it ──
     0.00–0.30  logo settles from 1.28x
     0.04–0.42  burger rises into frame from below
     0.10–0.34  headline resolves between the logo and the food
     0.12–0.50  logo recedes to a watermark
     0.14–0.54  philly and shake slide in from the sides
     0.50–0.80  hold; food floats apart a little
     0.80–1.00  gold apron rises over everything and hands off to the proof strip */
  (function hero() {
    const st = $('#hero');
    const logo = $('.l-logo', st), head = $('.l-head', st), burger = $('.l-burger', st);
    const philly = $('.l-philly', st), shake = $('.l-shake', st);
    const sub = $('.hero__sub', st), copy = $('.hero__copy', st), kicker = $('.hero__kicker', st), apron = $('.hero__apron', st);
    const bar = $('#heroBar'), cue = $('#scrollCue');
    const T = (el, x, y, s, r) => {
      el.style.transform = `translate3d(-50%,-50%,0) translate3d(${x}px,${y}px,0) rotate(${r}deg) scale(${s})`;
    };
    drive(st, (p) => {
      const vw = innerWidth / 100, vh = innerHeight / 100;
      const mob = innerWidth < 768;
      const e = smooth(range(p, 0.8, 1));
      const f = smooth(range(p, 0.5, 0.8));

      T(logo, 0, -p * 7 * vh - e * 14 * vh, lerp(1.28, 1, easeOut(range(p, 0, 0.3))), 0);
      logo.style.opacity = String(lerp(1, 0, smooth(range(p, 0.1, 0.46))));

      const h = easeOut(range(p, 0.1, 0.34));
      head.style.opacity = String(h);
      head.style.letterSpacing = `${lerp(0.5, 0, h)}em`;
      head.style.filter = h < 0.99 ? `blur(${(1 - h) * 10}px)` : '';
      head.style.transform = `translate3d(-50%,-50%,0) translate3d(0,${-e * 26 * vh}px,0) rotate(-3deg) scale(${lerp(0.94, 1, h)})`;

      const b = easeOut(range(p, 0.06, 0.42));
      burger.style.opacity = String(Math.min(1, b * 3));
      T(burger, 0, lerp(70, 0, b) * vh - f * 3 * vh - e * 22 * vh, lerp(0.7, 1, b) * (1 + f * 0.08), lerp(-8, 0, b));

      const ph = easeOut(range(p, 0.14, 0.5));
      philly.style.opacity = String(Math.min(1, ph * 3));
      T(philly, lerp(-70, 0, ph) * vw - f * (mob ? 2 : 5) * vw, -e * 34 * vh, lerp(0.8, 1, ph), lerp(-26, -9, ph) - f * 4);

      const sh = easeOut(range(p, 0.18, 0.54));
      shake.style.opacity = String(Math.min(1, sh * 3));
      T(shake, lerp(70, 0, sh) * vw + f * (mob ? 2 : 5) * vw, lerp(30, 0, sh) * vh - f * 2 * vh - e * 30 * vh, lerp(0.8, 1, sh), lerp(22, 7, sh) + f * 3);

      const a = 1 - range(p, 0.025, 0.09);
      const c = mob ? 0 : range(p, 0.52, 0.62) * (1 - range(p, 0.76, 0.83));
      const op = Math.max(a, c);
      sub.style.opacity = a > 0 ? '1' : '0';
      copy.style.opacity = String(op);
      copy.style.visibility = op < 0.02 ? 'hidden' : 'visible';
      copy.style.transform = `translate3d(0,${(1 - op) * 18}px,0)`;
      kicker.style.opacity = String(1 - range(p, 0.04, 0.12));

      apron.style.transform = `translate3d(0,${lerp(100, 0, e)}%,0)`;
      bar.style.transform = `scaleX(${p})`;
      cue.style.opacity = String(1 - range(p, 0, 0.04));
      if (simple) { copy.style.opacity = '1'; copy.style.visibility = 'visible'; copy.style.transform = 'none'; sub.style.opacity = '1'; }
    }, 0.62);
  })();

  /* live Omaha clock */
  (function clock() {
    const el = $('#clock');
    const fmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago', timeZoneName: 'short' });
    const tick = () => { el.textContent = `Omaha, NE · ${fmt.format(new Date())}`; };
    tick(); setInterval(tick, 30000);
  })();

  /* proof numbers count up once */
  (function counts() {
    const els = $$('[data-count]');
    if (reduced || !('IntersectionObserver' in window)) return;
    els.forEach((el) => { el.textContent = '0' + (el.dataset.suffix || ''); });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target, to = +el.dataset.count, s = el.dataset.suffix || '', t0 = performance.now();
      const step = (t) => {
        const k = easeOut(clamp((t - t0) / 1300));
        el.textContent = Math.round(to * k) + s;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }), { threshold: 0.6 });
    els.forEach((el) => io.observe(el));
  })();

  /* ── MENU REEL: the menu slides past while the page is pinned ── */
  (function reel() {
    const st = $('#menu'), track = $('#reelTrack');
    track.innerHTML = MENU.map((m, i) => `
      <li class="reel__card"><img src="${m.img}" alt="${m.name}" width="960" height="960" decoding="async" ${i < 3 ? '' : 'loading="lazy"'}></li>`).join('');
    const cards = $$('.reel__card', track), imgs = cards.map((c) => c.firstElementChild);
    $('#reelTotal').textContent = String(MENU.length).padStart(2, '0');
    const now = $('#reelNow'), bar = $('#reelBar');
    const detail = $('#reelDetail'), dCat = $('#dCat'), dName = $('#dName'), dPrice = $('#dPrice'), dDesc = $('#dDesc'), dAdd = $('#dAdd');
    const dTags = document.createElement('div'); dTags.className = 'tags'; dAdd.before(dTags);
    let current = -1;
    const show = (i) => {
      const m = MENU[i];
      dCat.textContent = m.cat; dName.textContent = m.name; dPrice.textContent = `$${m.price}`;
      dDesc.textContent = m.desc; dTags.innerHTML = (m.tags || []).map((t) => '<span>' + t + '</span>').join(''); dAdd.textContent = m.add; dAdd.hidden = !m.add;
      now.textContent = String(i + 1).padStart(2, '0');
      detail.classList.remove('is-swap'); void detail.offsetWidth; detail.classList.add('is-swap');
    };
    drive(st, (p) => {
      const vw = innerWidth, mob = vw < 768;
      const FOCUS = mob ? 0.5 : 0.66;
      const k = range(p, 0.03, 0.97);
      const lastC = cards[cards.length - 1].offsetLeft + cards[cards.length - 1].offsetWidth / 2;
      const travel = Math.max(0, lastC - FOCUS * vw);
      track.style.transform = `translate3d(${-k * travel}px,0,0)`;
      const rects = cards.map((c) => c.getBoundingClientRect());
      let nearest = 0, best = Infinity;
      rects.forEach((r, i) => {
        const off = (r.left + r.width / 2 - vw * FOCUS) / vw;
        const a = clamp(Math.abs(off) * (mob ? 1.4 : 1.7));
        cards[i].style.opacity = String(1 - a * 0.6);
        cards[i].style.transform = `scale(${1 - a * 0.1})`;
        if (Math.abs(off) < best) { best = Math.abs(off); nearest = i; }
      });
      bar.style.transform = `scaleX(${k})`;
      if (nearest !== current) { current = nearest; show(nearest); }
    });
  })();

  /* ── WHERE WE ROLL: a route that draws itself through the service area ── */
  (function area() {
    const st = $('#area'), NS = 'http://www.w3.org/2000/svg';
    const n = AREA.length;
    const mk = (tag, attrs, parent) => {
      const el = document.createElementNS(NS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      parent && parent.appendChild(el);
      return el;
    };
    // Desktop: left to right in a wave. Mobile: top to bottom in a serpentine.
    const ptsD = AREA.map((_, i) => ({ x: 90 + (i * 1020) / (n - 1), y: i % 2 ? 128 : 292 }));
    const ptsM = AREA.map((_, i) => ({ x: i % 2 ? 340 : 232, y: 36 + (i * 488) / (n - 1) }));
    const legPath = (a, b, vertical) => vertical
      ? `M${a.x} ${a.y} C ${a.x} ${(a.y + b.y) / 2}, ${b.x} ${(a.y + b.y) / 2}, ${b.x} ${b.y}`
      : `M${a.x} ${a.y} C ${(a.x + b.x) / 2} ${a.y}, ${(a.x + b.x) / 2} ${b.y}, ${b.x} ${b.y}`;

    const build = (svg, pts, vertical) => {
      const ghost = mk('g', { class: 'r-ghost-g' }, svg);
      const legsG = mk('g', {}, svg);
      const legs = [], nodes = [];
      for (let i = 0; i < n - 1; i++) {
        const d = legPath(pts[i], pts[i + 1], vertical);
        mk('path', { d, class: 'r-ghost' }, ghost);
        const leg = mk('path', { d, class: 'r-leg', pathLength: '1', 'stroke-dasharray': '1 1', 'stroke-dashoffset': '1' }, legsG);
        legs.push(leg);
      }
      pts.forEach((pt, i) => {
        const g = mk('g', { class: 'r-node' }, svg);
        mk('circle', { cx: pt.x, cy: pt.y, r: 15 }, g);
        const num = mk('text', { x: pt.x, y: pt.y + 4.5, class: 'r-n' }, g); num.textContent = i + 1;
        const t = mk('text', {}, g);
        t.textContent = AREA[i].name;
        if (vertical) {
          // Labels sit in a fixed left column; the zigzag runs down the right.
          t.setAttribute('x', 22); t.setAttribute('y', pt.y + 7); t.setAttribute('text-anchor', 'start');
        } else {
          const up = pt.y < 200;
          t.setAttribute('x', pt.x); t.setAttribute('y', pt.y + (up ? -28 : 50)); t.setAttribute('text-anchor', 'middle');
        }
        nodes.push(g);
      });
      const rider = mk('g', { class: 'r-rider' }, svg);
      mk('circle', { r: 17 }, rider); mk('circle', { r: 6 }, rider);
      rider.setAttribute('transform', `translate(${pts[0].x} ${pts[0].y})`);
      return { legs, nodes, rider, pts };
    };
    const views = [build($('#routeD'), ptsD, false), build($('#routeM'), ptsM, true)];
    const countEl = $('#areaCount'), cityEl = $('#areaCity');
    let lastIdx = -1, lastLit = -1;
    drive(st, (p) => {
      const u = range(p, 0.05, 0.93) * (n - 1); // 0 → 7 legs
      const active = clamp(Math.floor(u), 0, n - 2);
      views.forEach((v) => {
        v.legs.forEach((leg, i) => {
          const k = easeOut(clamp(u - i));
          leg.style.strokeDashoffset = String(1 - k);
          if (i === active) {
            const pt = leg.getPointAtLength(leg.getTotalLength() * k);
            v.rider.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
          }
        });
        v.nodes.forEach((g, i) => g.classList.toggle('on', i <= u + 0.02));
      });
      const lit = clamp(Math.floor(u + 0.02) + 1, 1, n);
      if (lit !== lastLit) { lastLit = lit; countEl.textContent = lit; }
      const idx = clamp(Math.round(u), 0, n - 1);
      if (idx !== lastIdx) { lastIdx = idx; cityEl.textContent = `${AREA[idx].name}, ${AREA[idx].st}`; }
    });
  })();

  /* ── simple scroll switch + per-stage skip ── */
  (function motion() {
    const btns = [$('#motionToggle'), $('#motionToggle2')].filter(Boolean);
    const paint = () => btns.forEach((b) => {
      b.setAttribute('aria-pressed', String(simple));
      b.querySelector('span').textContent = simple ? 'Simple scroll: on' : 'Simple scroll';
    });
    const set = (v) => {
      const keep = scrollY / Math.max(1, root.scrollHeight - innerHeight);
      simple = v;
      try { localStorage.setItem('sb-simple', v ? '1' : '0'); } catch (e) { /* private mode */ }
      root.classList.toggle('simple', v);
      if (v && lenis) { lenis.destroy(); lenis = null; }
      if (!v) makeLenis();
      resets.forEach((f) => f());
      requestAnimationFrame(() => scrollTo(0, keep * Math.max(0, root.scrollHeight - innerHeight)));
      paint();
    };
    btns.forEach((b) => b.addEventListener('click', () => set(!simple)));
    paint();
    $$('.skipstage[data-skip]').forEach((b) => b.addEventListener('click', () => {
      const t = $(b.dataset.skip);
      if (t) goTo(t, -60);
    }));
  })();

  /* ── menu board, simple-mode grid, event chips, build sheet ── */
  (function render() {
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const row = (m) => '<li><span class="n">' + esc(m.name) + '</span><i></i><b>$' + m.price + '</b>' +
      (m.tags ? '<span class="t">' + m.tags.map(esc).join(' · ') + '</span>' : '') +
      (m.add ? '<span class="a">' + esc(m.add) + '</span>' : '') + '</li>';
    const burgers = MENU.filter((m) => /burger/i.test(m.cat));
    const phillys = MENU.filter((m) => !/burger/i.test(m.cat));
    $('#boardBurgers').innerHTML = burgers.map(row).join('');
    $('#boardPhillys').innerHTML = phillys.map(row).join('');
    $('#menuGrid').innerHTML = '<div class="wrap"><div class="menu-grid__head"><p class="eyebrow"><span class="no">01</span>The menu</p><h2 class="hl h2">Smashed to order.</h2></div><div class="menu-grid__cards">' +
      MENU.map((m) => '<article class="mcard"><img src="' + m.img + '" alt="' + esc(m.name) + '" width="480" height="480" loading="lazy" decoding="async"><div class="mcard__b"><div class="mcard__row"><h3>' + esc(m.name) + '</h3><b class="gold">$' + m.price + '</b></div><p>' + esc(m.desc) + '</p>' +
        (m.add ? '<p class="add">' + esc(m.add) + '</p>' : '') +
        (m.tags ? '<div class="tags">' + m.tags.map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>' : '') + '</div></article>').join('') + '</div></div>';
    const ev = $('#eventTypes');
    if (ev && window.SB.EVENTS) ev.innerHTML = window.SB.EVENTS.map((e) => '<li>' + esc(e) + '</li>').join('');
    const steps = $$('#buildSteps li'), pins = $$('#buildStage .pin');
    const on = (n) => { steps.forEach((s) => s.classList.toggle('on', s.dataset.step === n)); pins.forEach((p) => p.classList.toggle('on', p.dataset.step === n)); };
    if (steps.length && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) on(e.target.dataset.step); }), { rootMargin: '-40% 0px -45% 0px' });
      steps.forEach((s) => io.observe(s));
    }
    on('1');
    pins.forEach((p) => p.addEventListener('click', () => {
      on(p.dataset.step);
      const li = steps.find((s) => s.dataset.step === p.dataset.step);
      if (li) li.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }));
  })();

  /* ── footer wordmark fitted edge to edge by measurement ── */
  (function wordmark() {
    const el = $('#wordmark'), parent = el.parentElement, PROBE = 100;
    const fit = () => {
      el.style.fontSize = `${PROBE}px`;
      const cs = getComputedStyle(parent);
      const avail = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const natural = el.offsetWidth;
      if (natural > 0) el.style.fontSize = `${(PROBE * avail) / natural}px`;
    };
    fit();
    document.fonts && document.fonts.ready.then(fit);
    new ResizeObserver(fit).observe(parent);
  })();
})();
