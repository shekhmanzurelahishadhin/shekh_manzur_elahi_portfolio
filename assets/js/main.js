(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ========================================================
     THEME
     The hero, projects band and footer are always dark; the
     theme switches the content sheet between light and navy.
     Where supported, the new theme opens as a circle from the
     toggle button (View Transitions).
     ======================================================== */
  const themeToggle = document.getElementById('themeToggle');

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('sme-theme', theme); } catch (e) {}
  }

  let stored = null;
  try { stored = localStorage.getItem('sme-theme'); } catch (e) {}
  applyTheme(stored || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  const canVT = !!document.startViewTransition && !reduceMotion;
  if (themeToggle) themeToggle.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    if (!canVT) { applyTheme(next); return; }
    const r = themeToggle.getBoundingClientRect();
    root.style.setProperty('--vx', (r.left + r.width / 2) + 'px');
    root.style.setProperty('--vy', (r.top + r.height / 2) + 'px');
    root.classList.add('vt-theme');
    const vt = document.startViewTransition(() => applyTheme(next));
    vt.ready.catch(() => {});
    vt.finished.catch(() => {}).then(() => root.classList.remove('vt-theme'));
  });

  /* ========================================================
     PROJECT RENDERING
     PROJECT_DATA (projects.js) feeds two layouts:
       [data-projects][data-layout=stack]  sticky stacked cards (home)
       [data-projects]              grid cards (projects.html)
     ======================================================== */
  const DATA = window.PROJECT_DATA || [];
  const PROJECTS = {};
  DATA.forEach((p) => { PROJECTS[p.key] = p; });

  const CAT_LABEL = { ai: 'AI', nextjs: 'Next.js', react: 'React.js', laravel: 'Laravel', fullstack: 'Full Stack' };
  function primaryTag(p) {
    const first = p.cat.split(' ')[0];
    return CAT_LABEL[first] || 'Project';
  }

  function visual(p, withChips) {
    const chips = withChips ? `<div class="pv-chips">${p.chips.slice(0, 3).map(() => '<span></span>').join('')}</div>` : '';
    if (p.img) return `<div class="pv has-img ${p.tone}" aria-hidden="true"><img class="pv-img" src="${p.img}" alt="" loading="lazy" decoding="async"/></div>`;
    return `<div class="pv ${p.tone}" aria-hidden="true"><i class="fas ${p.icon} pv-ico"></i>${chips}</div>`;
  }

  function fillChips(scope, sel, list) {
    scope.querySelectorAll(sel).forEach((s, i) => { s.textContent = list[i]; });
  }

  function renderProjectCards() {
    const list = document.querySelector('[data-projects]');
    if (!list || !DATA.length) return;

    const limit = parseInt(list.dataset.limit, 10);
    const items = Number.isFinite(limit) ? DATA.slice(0, limit) : DATA;

    list.innerHTML = '';
    items.forEach((p, i) => {
      const card = document.createElement('article');
      card.className = 'proj-card lit-card reveal';
      card.style.setProperty('--i', i);
      card.dataset.cat = p.cat;
      card.dataset.key = p.key;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', p.title + ' — view details');
      card.dataset.search = (p.title + ' ' + p.blurb + ' ' + p.stack.join(' ') + ' ' + p.chips.join(' ')).toLowerCase();

      const links = p.links.map((l) => l.private
        ? `<a href="#" data-noopen><i class="${l.icon}"></i> ${l.label}</a>`
        : `<a href="${l.href}" target="_blank" rel="noopener"><i class="${l.icon}"></i> ${l.label}</a>`
      ).join('');

      card.innerHTML = `
        ${visual(p, true)}
        <div class="proj-body">
          <span class="tag"></span>
          <h3></h3>
          <p></p>
          <div class="chip-row">${p.chips.map(() => '<span></span>').join('')}</div>
          <div class="proj-foot">
            <span class="proj-more">View details <i class="fas fa-arrow-right"></i></span>
            <div class="proj-links">${links}</div>
          </div>
        </div>`;

      // text set via textContent so data can never inject markup
      card.querySelector('.tag').textContent = primaryTag(p);
      card.querySelector('h3').textContent = p.title;
      card.querySelector('.proj-body p').textContent = p.blurb;
      fillChips(card, '.proj-body .chip-row span', p.chips);
      fillChips(card, '.pv-chips span', p.chips);
      if (!p.links.length) card.querySelector('.proj-links').remove();

      list.appendChild(card);
    });
  }

  renderProjectCards();

  (function projectCount() {
    const el = document.getElementById('projCount');
    const list = document.querySelector('[data-projects]');
    if (!el || !list || !DATA.length) return;
    const total = DATA.length;
    const shown = list.children.length;
    el.textContent = shown < total ? `Showing ${shown} of ${total} projects` : `${total} projects in total`;
  })();

  /* ========================================================
     LIVE SCHEMA (canvas behind the hero)
     Tables on a grid, joined by right-angled relation lines.
     Pulses travel the lines; a table row lights up when one
     arrives. Lines brighten near the cursor. Only runs while
     the hero is on screen.
     ======================================================== */
  (function schemaCanvas() {
    const canvas = document.getElementById('bg-canvas');
    const host = document.querySelector('.hero, .page-hero, .nf');
    const ctx = canvas && canvas.getContext && canvas.getContext('2d');
    if (!ctx || !host) return;

    const CELL = 40, POP = '45,212,191', LINE = '148,163,184';
    // [x, y] as a share of the area, then number of rows
    const WIDE = [[0.015, 0.1, 3], [0.3, 0.02, 2], [0.56, 0.03, 2], [0.9, 0.08, 3], [0.53, 0.8, 3], [0.34, 0.93, 2], [0.01, 0.84, 3], [0.6, 0.84, 2], [0.93, 0.66, 4]];
    const SMALL = [[0.62, 0.05, 3], [0.02, 0.4, 2], [0.7, 0.46, 3], [0.03, 0.72, 4], [0.76, 0.86, 2]];
    const LINKS_W = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [4, 7], [7, 8], [3, 8], [0, 6]];
    const LINKS_S = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4]];
    let W = 0, H = 0, wide = true, nodes = [], links = [], pulses = [];
    let mx = -9999, my = -9999, px = 0, py = 0;

    function route(a, b) {
      // leave from the side facing the other table, turn at the midpoint
      const pts = [];
      if (Math.abs(a.x - b.x) < a.w) {
        const top = a.y < b.y ? a : b, bot = a.y < b.y ? b : a;
        pts.push([top.x + 20, top.y + top.h], [top.x + 20, (top.y + top.h + bot.y) / 2], [bot.x + 40, (top.y + top.h + bot.y) / 2], [bot.x + 40, bot.y]);
      } else {
        const l = a.x < b.x ? a : b, r = a.x < b.x ? b : a;
        const mid = Math.round((l.x + l.w + r.x) / 2 / CELL) * CELL;
        pts.push([l.x + l.w, l.y + 34], [mid, l.y + 34], [mid, r.y + 34], [r.x, r.y + 34]);
      }
      let len = 0;
      const seg = [];
      for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); len += d; }
      return { pts, seg, len };
    }
    function at(l, d) {
      let i = 0;
      while (i < l.seg.length - 1 && d > l.seg[i]) { d -= l.seg[i]; i++; }
      const t = l.seg[i] ? Math.min(1, Math.max(0, d / l.seg[i])) : 0, p = l.pts[i], q = l.pts[i + 1];
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    }

    function build() {
      const strip = host.querySelector('.logos');
      W = root.clientWidth;
      H = host.offsetHeight - (strip ? strip.offsetHeight : 0);
      wide = W > 900;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nodes = (wide ? WIDE : SMALL).map(([x, y, rows]) => ({
        x: Math.round(x * W / CELL) * CELL, y: Math.round(y * H / CELL) * CELL + 10,
        w: wide ? 112 : 84, rows, h: 20 + rows * 16, hit: 0, row: 0
      }));
      links = (wide ? LINKS_W : LINKS_S).map(([a, b]) => Object.assign(route(nodes[a], nodes[b]), { a, b }));
      pulses = links.filter((l, i) => i % 2 === 0 || !wide).map((l, i) => ({ l, d: (i * 137) % l.len, v: 105 + (i % 3) * 30 }));
    }

    function draw(dt) {
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(-px * 10, -py * 8);
      const near = (x, y) => Math.max(0, 1 - Math.hypot(x - mx, y - my) / 260);
      ctx.lineWidth = 1.25; ctx.lineJoin = 'round';
      links.forEach((l) => {
        const m = at(l, l.len / 2);
        ctx.strokeStyle = `rgba(${LINE},${0.2 + near(m[0], m[1]) * 0.5})`;
        ctx.beginPath();
        ctx.moveTo(l.pts[0][0], l.pts[0][1]);
        for (let i = 1; i < l.pts.length - 1; i++) ctx.arcTo(l.pts[i][0], l.pts[i][1], l.pts[i + 1][0], l.pts[i + 1][1], 8);
        ctx.lineTo(l.pts[l.pts.length - 1][0], l.pts[l.pts.length - 1][1]);
        ctx.stroke();
      });
      nodes.forEach((n) => {
        n.hit = Math.max(0, n.hit - dt * 1.1);
        const g = near(n.x + n.w / 2, n.y + n.h / 2);
        ctx.fillStyle = `rgba(17,26,46,0.85)`;
        ctx.fillRect(n.x, n.y, n.w, n.h);
        ctx.fillStyle = `rgba(${LINE},${0.2 + g * 0.35})`;
        ctx.fillRect(n.x, n.y, n.w, 15);
        if (n.hit > 0) { ctx.fillStyle = `rgba(${POP},${n.hit * 0.8})`; ctx.fillRect(n.x + 1, n.y + 17 + n.row * 16, n.w - 2, 15); }
        ctx.fillStyle = `rgba(${LINE},${0.28 + g * 0.4})`;
        for (let r = 0; r < n.rows; r++) {
          ctx.fillRect(n.x + 9, n.y + 22 + r * 16, 5, 5);
          ctx.fillRect(n.x + 22, n.y + 23 + r * 16, (n.w - 34) * (0.45 + ((r * 37 + n.x) % 50) / 100), 3);
        }
        ctx.strokeStyle = `rgba(${LINE},${0.3 + g * 0.5})`;
        ctx.strokeRect(n.x, n.y, n.w, n.h);
      });
      pulses.forEach((p) => {
        p.d += p.v * dt;
        if (p.d >= p.l.len) {
          const n = nodes[p.l.b]; n.hit = 1; n.row = Math.floor(Math.random() * n.rows);
          // carry on along another line
          p.l = links[Math.floor(Math.random() * links.length)]; p.d = 0;
        }
        for (let k = 0; k < 7; k++) {
          const d = p.d - k * 5; if (d < 0) break;
          const c = at(p.l, d);
          ctx.fillStyle = `rgba(${POP},${0.95 - k * 0.13})`;
          ctx.fillRect(c[0] - 2.5, c[1] - 2.5, 5, 5);
        }
      });
      ctx.restore();
      // quieten the drawing behind the text column
      ctx.globalCompositeOperation = 'destination-out';
      const f = ctx.createLinearGradient(0, 0, W, 0);
      const quiet = wide ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.85)';
      f.addColorStop(0, quiet); f.addColorStop(wide ? 0.46 : 1, quiet);
      if (wide) f.addColorStop(0.62, 'rgba(0,0,0,0)');
      ctx.fillStyle = f; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }

    build(); draw(0);
    canvas.classList.add('ready');
    let rt = 0;
    const rebuild = () => { clearTimeout(rt); rt = setTimeout(() => { build(); draw(0); }, 120); };
    window.addEventListener('resize', rebuild);
    window.addEventListener('load', rebuild);
    if (reduceMotion) return;

    let tx = 0, ty = 0, last = 0, onScreen = true, raf = 0;
    window.addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY + window.scrollY;
      tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
    function frame(now) {
      raf = 0;
      if (!onScreen || document.hidden) { last = 0; return; }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      px += (tx - px) * 0.05; py += (ty - py) * 0.05;
      draw(dt);
      raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) wake(); }).observe(host);
    document.addEventListener('visibilitychange', wake);
    wake();
  })();

  /* ========================================================
     HERO STATS: three small tables wired in a loop around the
     portrait. A pulse runs 1 → 2 → 3 → 1.
     ======================================================== */
  (function heroWires() {
    const stage = document.querySelector('.hero-stage');
    if (!stage) return;
    const f = [1, 2, 3].map((n) => stage.querySelector('.hf-' + n));
    if (f.some((x) => !x)) return;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'hero-wires');
    svg.setAttribute('aria-hidden', 'true');
    const make = (cls) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); svg.appendChild(p); return p; };
    const base = f.map(() => make('')), pulse = f.map(() => make('pulse'));
    pulse.forEach((p, i) => { p.style.animationDelay = (i * 1.2) + 's'; });
    stage.appendChild(svg);

    function layout() {
      const b = f.map((el) => ({ l: el.offsetLeft, t: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));
      const [a, c, d] = b, top = stage.offsetHeight * 0.06;
      const ax = a.l + a.w * 0.6, cx = c.l + c.w * 0.5, dx = d.l + d.w * 0.5, dy = d.t + d.h * 0.5;
      const mid = (a.t + a.h + d.t) / 2;
      const D = [
        `M${ax} ${a.t}V${top + 10}Q${ax} ${top} ${ax - 10} ${top}H${cx + 10}Q${cx} ${top} ${cx} ${top + 10}V${c.t}`,
        `M${cx} ${c.t + c.h}V${dy - 10}Q${cx} ${dy} ${cx + 10} ${dy}H${d.l}`,
        `M${dx} ${d.t}V${mid}H${ax}V${a.t + a.h}`
      ];
      D.forEach((path, i) => {
        base[i].setAttribute('d', path); pulse[i].setAttribute('d', path);
        pulse[i].style.setProperty('--len', Math.ceil(pulse[i].getTotalLength()));
      });
    }
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('load', layout);
    if (window.ResizeObserver) new ResizeObserver(layout).observe(stage);
  })();

  /* ========================================================
     NAV: drawer, scroll state, active link, back-to-top
     ======================================================== */
  const hamburger = document.getElementById('navHamburger');
  const drawer = document.getElementById('navDrawer');
  function setDrawer(open) {
    if (!drawer || !hamburger) return;
    hamburger.classList.toggle('open', open);
    drawer.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  if (hamburger) hamburger.addEventListener('click', () => setDrawer(!drawer.classList.contains('open')));
  if (drawer) drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrawer(false)));

  const navbar = document.getElementById('navbar');
  const btt = document.getElementById('back-top');
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-pill a');

  // reading progress: thin bar on top + ring around back-to-top
  const progress = document.createElement('div');
  progress.className = 'scroll-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.prepend(progress);

  // one marker that slides between the nav links
  const pill = document.querySelector('.nav-pill');
  let ind = null, indFor;
  if (pill) { ind = document.createElement('span'); ind.className = 'nav-ind'; ind.setAttribute('aria-hidden', 'true'); pill.appendChild(ind); }
  function moveInd(force) {
    if (!ind) return;
    const a = pill.querySelector('a.active') || null;
    if (a === indFor && !force) return;
    indFor = a;
    ind.style.opacity = a ? 1 : 0;
    if (a) { ind.style.width = (a.offsetWidth - 30) + 'px'; ind.style.transform = `translateX(${a.offsetLeft + 15}px)`; }
  }
  window.addEventListener('resize', () => moveInd(true));
  window.addEventListener('load', () => moveInd(true));

  let ticking = false, lastTop = 0, goingUp = false;
  const contactEl = document.getElementById('contact');
  function onScroll() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    progress.style.transform = `scaleX(${p.toFixed(4)})`;
    if (btt) btt.style.setProperty('--p', p.toFixed(4));
    if (navbar) navbar.classList.toggle('scrolled', y > 30);
    // on phones it only appears while scrolling up, so it never sits on text you are reading
    const small = window.innerWidth <= 640;
    if (y !== lastTop) { goingUp = y < lastTop; lastTop = y; }
    const atForm = small && contactEl && contactEl.getBoundingClientRect().top < window.innerHeight * 0.6;
    if (btt) btt.classList.toggle('show', y > 600 && (!small || (goingUp && !atForm)));

    let current = '';
    // getBoundingClientRect, not offsetTop: sections inside the sheet are offset from the sheet
    sections.forEach((s) => { if (s.getBoundingClientRect().top <= 140) current = s.id; });
    // on projects.html the active link is set in the markup
    if (navLinks.length && navLinks[0].getAttribute('href')[0] === '#') navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
    moveInd();
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();
  if (btt) btt.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (href === '#' || a.hasAttribute('data-noopen')) return;
      const t = document.querySelector(href);
      if (!t) return;
      e.preventDefault();
      const gap = parseFloat(getComputedStyle(t).scrollMarginTop) || 0;
      window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - gap, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  /* ========================================================
     LETTER SPLITTING (words stay whole, letters animate)
     ======================================================== */
  function splitInto(el, text, start) {
    let n = start || 0;
    text.trim().split(/\s+/).forEach((word, wi) => {
      if (wi) el.appendChild(document.createTextNode(' '));
      const w = document.createElement('span');
      w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      [...word].forEach((ch) => {
        const c = document.createElement('span');
        c.className = 'c'; c.textContent = ch; c.style.setProperty('--c', n++);
        w.appendChild(c);
      });
      el.appendChild(w);
    });
    return n;
  }

  // section headings: letters open from condensed to wide on reveal
  const secTitles = [...document.querySelectorAll('.sec-title.reveal')];
  secTitles.forEach((h) => {
    const text = h.textContent.trim();
    h.setAttribute('aria-label', text);
    h.textContent = '';
    splitInto(h, text);
  });
  // hold the final height so a heading that wraps when wide never pushes the page down
  function holdTitles() {
    secTitles.forEach((h) => {
      const was = h.classList.contains('in');
      h.style.minHeight = '';
      h.classList.add('measuring', 'in');
      h.style.minHeight = h.offsetHeight + 'px';
      if (!was) { h.classList.remove('in'); void h.offsetHeight; }
      h.classList.remove('measuring');
    });
  }
  holdTitles();
  window.addEventListener('resize', holdTitles);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(holdTitles);

  /* ========================================================
     HERO: the name widens in letter by letter, then its letters
     swell toward the cursor (Archivo's width + weight axes)
     ======================================================== */
  (function heroIntro() {
    const title = document.querySelector('[data-split]');
    if (title) {
      const text = title.textContent.trim();
      title.setAttribute('aria-label', text);
      title.classList.add('split');
      title.textContent = '';
      const cut = text.indexOf(',') + 1 || text.length;
      const name = document.createElement('span');
      name.className = 'ht-name';
      const n = splitInto(name, text.slice(0, cut));
      title.appendChild(name);
      if (cut < text.length) {
        const role = document.createElement('span');
        role.className = 'ht-role appear';
        role.setAttribute('aria-hidden', 'true');
        role.textContent = text.slice(cut).trim();
        title.appendChild(document.createTextNode(' '));
        title.appendChild(role);
      }
      if (!reduceMotion) {
        const REST = 108, WGHT = 800;
        const ls = [...name.querySelectorAll('.c')].map((el, i) => ({ el, w: 88, g: 600, at: i * 22, x: 0, y: 0 }));
        const paint = (l) => { l.el.style.fontVariationSettings = `"wdth" ${l.w.toFixed(1)}, "wght" ${l.g.toFixed(0)}`; };
        ls.forEach(paint);
        let cx = -9999, cy = -9999, raf = 0;
        let t0 = 0;
        const step = (now) => {
          raf = 0;
          let busy = false;
          ls.forEach((l) => { const r = l.el.getBoundingClientRect(); l.x = r.left + r.width / 2; l.y = r.top + r.height / 2; });
          ls.forEach((l) => {
            const go = now - t0 > l.at;
            const k = go ? Math.max(0, 1 - Math.hypot(l.x - cx, (l.y - cy) * 1.2) / 210) : 0;
            const tw = go ? REST + k * (125 - REST) : 88, tg = go ? WGHT + k * 100 : 600;
            l.w += (tw - l.w) * 0.12; l.g += (tg - l.g) * 0.12;
            if (!go || Math.abs(tw - l.w) > 0.15 || Math.abs(tg - l.g) > 1) busy = true;
            paint(l);
          });
          if (busy) raf = requestAnimationFrame(step);
        };
        const wake = () => { if (t0 && !raf) raf = requestAnimationFrame(step); };
        // wait briefly for the real font, so the name never jumps from the fallback
        name.style.opacity = 0;
        const begin = () => { if (t0) return; t0 = performance.now(); name.style.opacity = ''; wake(); };
        setTimeout(begin, 400);
        if (document.fonts && document.fonts.load) document.fonts.load('800 1em Archivo').then(begin, begin); else begin();
        if (window.matchMedia('(hover: hover)').matches) {
          const area = title.closest('.hero, .page-hero') || title;
          area.addEventListener('pointermove', (e) => { cx = e.clientX; cy = e.clientY; wake(); }, { passive: true });
          area.addEventListener('pointerleave', () => { cx = cy = -9999; wake(); });
        }
      }
    }
    const appear = [...document.querySelectorAll('.appear')];
    const base = 0.05;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      appear.forEach((el, i) => {
        // anything inside the hero follows the title; the rest is handled by the reveal observer
        if (el.closest('.hero') || el.closest('.page-hero') || el.closest('.nf')) {
          el.style.transitionDelay = (el.closest('.logos') ? 0 : el.matches('.hero-stage, .hero-actions') ? 0.05 : base + i * 0.04).toFixed(2) + 's';
          if (!el.closest('.logos')) el.classList.add('in');
        }
      });
    }));
  })();

  /* ========================================================
     SCROLL REVEAL + COUNTERS + EDU BARS
     ======================================================== */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      revealObserver.unobserve(entry.target);
      // the stagger is only for the entrance, not for later hovers
      setTimeout(() => { entry.target.style.transitionDelay = ''; }, 1800);
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

  // stagger siblings that enter together
  document.querySelectorAll('.pills').forEach((ul) => [...ul.children].forEach((li, i) => li.style.setProperty('--n', i)));
  document.querySelectorAll('.contact-title').forEach((el) => revealObserver.observe(el));
  document.querySelectorAll('.reveal, .logos .appear').forEach((el) => {
    const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.classList.contains('reveal')) : [];
    const idx = Math.max(0, sibs.indexOf(el));
    if (!el.classList.contains('proj-card')) el.style.transitionDelay = (Math.min(idx, 6) * 80) + 'ms';
    revealObserver.observe(el);
  });

  const countObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = parseFloat(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      const dec = (el.dataset.count.split('.')[1] || '').length;
      if (reduceMotion) { el.textContent = target.toFixed(dec) + suffix; countObserver.unobserve(el); return; }
      const dur = 1400;
      const start = performance.now();
      (function step(now) {
        const p = Math.min((now - start) / dur, 1);
        el.textContent = (target * (1 - Math.pow(1 - p, 3))).toFixed(dec) + suffix;
        if (p < 1) requestAnimationFrame(step);
      })(start);
      countObserver.unobserve(el);
    });
  }, { threshold: 0.5 });
  document.querySelectorAll('[data-count]').forEach((el) => countObserver.observe(el));

  const barObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.style.width = entry.target.dataset.pct + '%';
      barObserver.unobserve(entry.target);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('.edu-bar i[data-pct]').forEach((b) => barObserver.observe(b));

  /* ========================================================
     CURSOR LIGHT on card borders
     ======================================================== */
  if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.skill-group, .edu-card, .xp-card').forEach((el) => el.classList.add('lit-card'));
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest && e.target.closest('.lit-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
    }, { passive: true });
  }

  /* ========================================================
     SCRUB TEXT: words light up as the paragraph scrolls by
     ======================================================== */
  (function scrubText() {
    const blocks = document.querySelectorAll('.scrub');
    if (!blocks.length) return;
    const all = [];
    blocks.forEach((block) => {
      // wrap words in text nodes only, so <strong> etc. survive
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const s = document.createElement('span');
          s.className = 'sw';
          s.textContent = part;
          frag.appendChild(s);
        });
        node.parentNode.replaceChild(frag, node);
      });
      all.push({ block, words: [...block.querySelectorAll('.sw')] });
    });

    if (reduceMotion) { all.forEach(({ words }) => words.forEach((w) => w.classList.add('lit'))); return; }

    function update() {
      const vh = window.innerHeight;
      all.forEach(({ block, words }) => {
        const r = block.getBoundingClientRect();
        // 0 when the top hits 85% of the viewport, 1 when the bottom reaches 45%
        const start = vh * 0.85, end = vh * 0.45;
        const total = (r.height + start - end);
        const p = Math.min(1, Math.max(0, (start - r.top) / total));
        const n = Math.round(p * words.length);
        words.forEach((w, i) => w.classList.toggle('lit', i < n));
      });
    }
    let raf = 0;
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
    window.addEventListener('resize', update);
    update();
  })();

  /* ========================================================
     STACKED PROJECT CARDS: earlier cards shrink and dim as
     the next one slides over them
     ======================================================== */
  (function stackCards() {
    const list = document.querySelector('[data-layout="stack"]');
    if (!list || reduceMotion) return;
    const cards = () => [...list.querySelectorAll('.proj-card:not(.hide)')];

    function update() {
      if (window.innerWidth <= 900) { cards().forEach((c) => { c.style.transform = ''; c.style.filter = ''; }); return; }
      const cs = cards();
      cs.forEach((card, i) => {
        const next = cs[i + 1];
        if (!next) { card.style.transform = ''; card.style.filter = ''; return; }
        const a = card.getBoundingClientRect();
        const b = next.getBoundingClientRect();
        // how far the next card has travelled over this one (0..1)
        const overlap = Math.min(1, Math.max(0, (a.bottom - b.top) / a.height));
        card.style.transform = `scale(${(1 - overlap * 0.06).toFixed(4)})`;
        card.style.filter = `brightness(${(1 - overlap * 0.25).toFixed(3)})`;
      });
    }
    let raf = 0;
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
    window.addEventListener('resize', update);
    list.__updateStack = update;
    update();
  })();

  /* ========================================================
     FOCUS STEPPER: numbered pills, auto-advance until touched
     ======================================================== */
  (function focusSteps() {
    const wrap = document.querySelector('[data-steps]');
    if (!wrap) return;
    const btns = [...wrap.querySelectorAll('[data-step]')];
    const panels = [...wrap.querySelectorAll('[data-step-panel]')];
    const label = wrap.querySelector('[data-step-label]');
    let cur = 0, timer = null, touched = false;

    function go(i, focus) {
      cur = (i + btns.length) % btns.length;
      btns.forEach((b, j) => {
        const on = j === cur;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
      });
      panels.forEach((p, j) => p.classList.toggle('active', j === cur));
      if (label) label.textContent = `Step ${cur + 1} : ${btns[cur].dataset.name}`;
      if (focus) btns[cur].focus();
    }
    function stop() { touched = true; clearInterval(timer); wrap.classList.remove('auto'); }

    btns.forEach((b, i) => {
      b.addEventListener('click', () => { stop(); go(i); });
      b.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d === undefined) return;
        e.preventDefault(); stop(); go(cur + d, true);
      });
    });
    go(0);

    if (!reduceMotion) {
      // only auto-advance while the stepper is on screen and nobody is reading or using it
      let visible = false, held = false;
      const sync = () => {
        clearInterval(timer);
        const run = visible && !held && !touched;
        wrap.classList.toggle('auto', run);
        if (run) timer = setInterval(() => go(cur + 1), 4500);
      };
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting; sync();
      }, { threshold: 0.4 }).observe(wrap);
      wrap.addEventListener('pointerenter', () => { held = true; sync(); });
      wrap.addEventListener('pointerleave', () => { held = false; sync(); });
      wrap.addEventListener('focusin', () => { held = true; sync(); });
      wrap.addEventListener('focusout', () => { held = false; sync(); });
    }
  })();

  /* ========================================================
     MARQUEES: duplicate content for a seamless loop
     ======================================================== */
  document.querySelectorAll('[data-marquee] .marquee-track').forEach((track) => {
    const clone = track.innerHTML;
    track.insertAdjacentHTML('beforeend', clone);
    [...track.children].slice(track.children.length / 2).forEach((c) => c.setAttribute('aria-hidden', 'true'));

    // the strip speeds up with your scrolling, then settles
    const anim = !reduceMotion && track.getAnimations ? track.getAnimations()[0] : null;
    if (!anim) return;
    let lastY = window.scrollY, rate = 1, raf = 0;
    const ease = () => {
      const v = Math.abs(window.scrollY - lastY); lastY = window.scrollY;
      rate += (1 + Math.min(v * 0.12, 7) - rate) * 0.12;
      anim.playbackRate = rate;
      raf = rate > 1.02 || v ? requestAnimationFrame(ease) : 0;
    };
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(ease); }, { passive: true });
  });

  /* ========================================================
     PROJECT FILTER (home tabs + archive search)
     ======================================================== */
  const projTabs = document.querySelectorAll('.proj-tab');
  const searchWrap = document.querySelector('.proj-search');
  const searchInput = document.getElementById('projSearch');
  const emptyState = document.querySelector('.proj-empty');
  let activeCat = 'all';

  function applyFilters() {
    const term = (searchInput ? searchInput.value : '').trim().toLowerCase();
    let visible = 0;
    document.querySelectorAll('[data-projects] .proj-card').forEach((card) => {
      const show = (activeCat === 'all' || card.dataset.cat.includes(activeCat)) &&
                   (!term || (card.dataset.search || '').includes(term));
      card.classList.toggle('hide', !show);
      // re-shown cards are revealed by the observer once they scroll into view
      if (show) visible++;
    });
    if (emptyState) emptyState.classList.toggle('show', visible === 0);
    const result = document.getElementById('projResult');
    if (result) {
      const total = document.querySelectorAll('[data-projects] .proj-card').length;
      result.textContent = visible === total ? `Showing all ${total} projects`
        : `Showing ${visible} of ${total} projects` + (term ? ` for “${term}”` : '');
    }
    const home = document.querySelector('[data-layout="stack"]');
    const count = document.getElementById('projCount');
    if (home && count) count.textContent = `Showing ${visible} of ${DATA.length} projects`;
    [...document.querySelectorAll('[data-projects] .proj-card:not(.hide)')].forEach((card, i) => card.style.setProperty('--i', i));
    if (home) home.scrollLeft = 0;
    const grid = document.querySelector('.proj-grid');
    if (grid) grid.classList.toggle('is-all', visible === grid.children.length);
    if (searchWrap) searchWrap.classList.toggle('filled', term.length > 0);

    const list = document.querySelector('[data-layout="stack"]');
    if (list && list.__updateStack) list.__updateStack();

    if (projTabs.length) {
      const url = new URL(window.location.href);
      if (activeCat === 'all') url.searchParams.delete('filter');
      else url.searchParams.set('filter', activeCat);
      history.replaceState(null, '', url);
    }
  }

  function selectCategory(cat) {
    activeCat = cat;
    projTabs.forEach((b) => {
      const on = b.dataset.cat === cat;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    applyFilters();
  }

  // in the archive grid, cards glide to their new places when the filter changes
  function switchCategory(cat) {
    const grid = document.querySelector('.proj-grid[data-projects]');
    if (!canVT || !grid) { selectCategory(cat); return; }
    const cards = [...grid.children];
    const name = (on) => cards.forEach((c) => { c.style.viewTransitionName = on ? 'card-' + c.dataset.key : ''; });
    name(true);
    const vt = document.startViewTransition(() => { selectCategory(cat); cards.forEach((c) => c.classList.add('in')); });
    vt.ready.catch(() => {});
    vt.finished.catch(() => {}).then(() => name(false));
  }

  projTabs.forEach((btn) => btn.addEventListener('click', () => {
    switchCategory(btn.dataset.cat);
    // keep the chosen chip in view when the chip row scrolls sideways on phones
    btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
  }));

  document.querySelectorAll('[data-clear-filters]').forEach((b) => b.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    selectCategory('all');
  }));

  if (searchInput) {
    searchInput.addEventListener('input', applyFilters);
    const clearBtn = searchWrap && searchWrap.querySelector('.clear');
    if (clearBtn) clearBtn.addEventListener('click', () => { searchInput.value = ''; applyFilters(); searchInput.focus(); });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && searchInput.value) { e.stopPropagation(); searchInput.value = ''; applyFilters(); }
    });
  }

  if (projTabs.length) {
    const wanted = new URLSearchParams(window.location.search).get('filter');
    const valid = wanted && [...projTabs].some((b) => b.dataset.cat === wanted);
    selectCategory(valid ? wanted : 'all');
  }

  /* ========================================================
     EXPERIENCE DURATIONS (computed so they never go stale)
     ======================================================== */
  (function experienceDurations() {
    function months(fromStr, toStr) {
      const [fy, fm] = fromStr.split('-').map(Number);
      const to = toStr ? toStr.split('-').map(Number) : null;
      const now = new Date();
      const ty = to ? to[0] : now.getFullYear();
      const tm = to ? to[1] : now.getMonth() + 1;
      return (ty - fy) * 12 + (tm - fm) + 1;
    }
    function label(n) {
      const y = Math.floor(n / 12), m = n % 12;
      if (!y) return m + ' mo';
      if (!m) return y + (y > 1 ? ' yrs' : ' yr');
      return y + (y > 1 ? ' yrs' : ' yr') + ' ' + m + ' mo';
    }
    document.querySelectorAll('.tl-dur[data-from]').forEach((el) => {
      el.textContent = label(months(el.dataset.from, el.dataset.to));
    });
    const since = document.querySelector('[data-since]');
    if (since) {
      const total = Math.floor(months(since.dataset.since) / 12);
      since.dataset.count = String(total);
      since.dataset.suffix = '+';
      since.textContent = total + '+';
    }
  })();

  /* ========================================================
     TYPING EFFECT
     ======================================================== */
  const typedEl = document.getElementById('typed');
  const phrases = ['Full Stack Web Developer', 'Laravel & PHP Engineer', 'ERP Systems Specialist', 'React.js Developer', 'Database Architect'];
  if (typedEl) {
    if (reduceMotion) {
      typedEl.textContent = phrases[0];
    } else {
      let pi = 0, ci = 0, deleting = false;
      (function type() {
        const word = phrases[pi];
        typedEl.textContent = word.slice(0, ci);
        let delay = deleting ? 45 : 85;
        if (!deleting && ci === word.length) { deleting = true; delay = 1800; }
        else if (deleting && ci === 0) { deleting = false; pi = (pi + 1) % phrases.length; delay = 350; }
        else { ci += deleting ? -1 : 1; }
        setTimeout(type, delay);
      })();
    }
  }

  /* ========================================================
     TOASTS
     ======================================================== */
  const toastHost = document.getElementById('toasts');
  const TOAST_ICON = { ok: 'fa-circle-check', err: 'fa-circle-exclamation', info: 'fa-circle-info' };
  function toast(message, kind) {
    if (!toastHost) return;
    kind = kind || 'info';
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = `<i class="fas ${TOAST_ICON[kind]}"></i><span></span>`;
    el.querySelector('span').textContent = message;
    toastHost.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }, 3200);
  }

  /* ========================================================
     PROJECT DETAIL MODAL
     ======================================================== */
  const modalRoot = document.getElementById('modal-root');
  const modalIcon = document.getElementById('modalIcon');
  let lastFocused = null;

  // the project's screenshot heads the detail view
  const cover = document.createElement('div');
  cover.className = 'modal-cover';
  cover.innerHTML = '<img alt=""/>';
  if (modalIcon) modalIcon.parentNode.insertBefore(cover, modalIcon);

  // where supported, the card's screenshot grows into the detail view
  function openModal(key, card) {
    const pv = card && card.querySelector('.pv.has-img');
    if (!canVT || !pv || !PROJECTS[key]) { showModal(key); return; }
    pv.style.viewTransitionName = 'cover';
    const panel = modalRoot.querySelector('.modal-panel');
    const vt = document.startViewTransition(() => {
      pv.style.viewTransitionName = '';
      cover.style.viewTransitionName = 'cover';
      panel.style.transition = 'none';
      showModal(key);
    });
    vt.ready.catch(() => {});
    vt.finished.catch(() => {}).then(() => { cover.style.viewTransitionName = ''; panel.style.transition = ''; });
  }

  function showModal(key) {
    const p = PROJECTS[key];
    if (!p || !modalRoot) return;
    lastFocused = document.activeElement;
    cover.style.display = p.img ? '' : 'none';
    if (p.img) cover.firstChild.src = p.img;
    modalIcon.style.marginTop = p.img ? '' : '1.6rem';
    modalRoot.querySelector('.modal-panel').scrollTop = 0;

    modalIcon.className = 'modal-icon ' + p.tone;
    modalIcon.innerHTML = `<i class="fas ${p.icon}"></i>`;
    document.getElementById('modalTitle').textContent = p.title;
    document.getElementById('modalRole').textContent = p.role;
    document.getElementById('modalDesc').textContent = p.desc;

    const pts = document.getElementById('modalPoints');
    pts.innerHTML = '';
    p.points.forEach((t) => { const li = document.createElement('li'); li.textContent = t; pts.appendChild(li); });

    const st = document.getElementById('modalStack');
    st.innerHTML = '';
    p.stack.forEach((t) => { const s = document.createElement('span'); s.textContent = t; st.appendChild(s); });

    const lk = document.getElementById('modalLinks');
    lk.innerHTML = '';
    const openable = p.links.filter((l) => l.href);
    openable.forEach((l) => {
      const a = document.createElement('a');
      a.href = l.href; a.target = '_blank'; a.rel = 'noopener';
      a.innerHTML = `<i class="${l.icon}"></i> ${l.label}`;
      lk.appendChild(a);
    });
    lk.style.display = openable.length ? '' : 'none';

    modalRoot.classList.add('open');
    document.body.style.overflow = 'hidden';
    modalRoot.querySelector('.modal-close').focus();
    history.replaceState(null, '', '#project-' + key);
  }

  function closeModal() {
    if (!modalRoot || !modalRoot.classList.contains('open')) return;
    modalRoot.classList.remove('open');
    document.body.style.overflow = '';
    if (window.location.hash.startsWith('#project-')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (lastFocused) lastFocused.focus();
  }

  if (modalRoot) {
    modalRoot.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = modalRoot.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    modalRoot.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeModal));
  }

  // one delegated handler covers stacked and grid cards
  document.addEventListener('click', (e) => {
    const card = e.target.closest('.proj-card');
    if (!card || !card.dataset.key) return;
    const link = e.target.closest('a');
    if (link && !link.hasAttribute('data-noopen')) return;
    if (link) e.preventDefault();
    openModal(card.dataset.key, card);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest && e.target.closest('.proj-card');
    if (!card || card !== e.target) return;
    e.preventDefault();
    openModal(card.dataset.key, card);
  });

  (function openFromHash() {
    const m = /^#project-(.+)$/.exec(window.location.hash);
    if (m && PROJECTS[m[1]]) setTimeout(() => openModal(m[1]), 300);
  })();

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeModal();
    if (drawer && drawer.classList.contains('open')) setDrawer(false);
  });

  /* ========================================================
     COPY TO CLIPBOARD
     ======================================================== */
  document.querySelectorAll('.ci-item.copyable').forEach((el) => {
    const copy = async () => {
      const value = el.dataset.copy;
      try {
        await navigator.clipboard.writeText(value);
        toast('Copied to clipboard: ' + value, 'ok');
      } catch (err) {
        toast('Could not copy — please select it manually.', 'err');
      }
    };
    el.addEventListener('click', copy);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copy(); } });
  });

  /* ========================================================
     CONTACT FORM → validation → WHATSAPP
     ======================================================== */
  const form = document.getElementById('contactForm');
  if (form) {
    const validateField = (input) => {
      const group = input.closest('.form-group');
      const v = input.value.trim();
      let ok;
      if (input.id === 'c-email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      else if (input.id === 'c-message') ok = v.length >= 10;
      else ok = v.length > 0;
      group.classList.toggle('invalid', !ok);
      return ok;
    };

    form.querySelectorAll('input, textarea').forEach((input) => {
      input.addEventListener('blur', () => validateField(input));
      input.addEventListener('input', () => {
        if (input.closest('.form-group').classList.contains('invalid')) validateField(input);
      });
    });

    let lastSubmit = null;
    form.querySelectorAll('button[type="submit"]').forEach((b) => b.addEventListener('click', () => { lastSubmit = b; }));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fields = [...form.querySelectorAll('input, textarea')];
      if (!fields.map(validateField).every(Boolean)) {
        toast('Please fix the highlighted fields.', 'err');
        const firstBad = form.querySelector('.form-group.invalid input, .form-group.invalid textarea');
        if (firstBad) firstBad.focus();
        return;
      }
      const name = document.getElementById('c-name').value.trim();
      const email = document.getElementById('c-email').value.trim();
      const subject = document.getElementById('c-subject').value.trim();
      const message = document.getElementById('c-message').value.trim();
      // the clicked button decides the channel: WhatsApp (default) or email
      // e.submitter is missing in Safari < 15.4, so fall back to the last clicked button
      const sub = e.submitter || lastSubmit;
      const via = (sub && sub.dataset.via) || 'whatsapp';
      lastSubmit = null;
      if (via === 'email') {
        const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;
        window.location.href = `mailto:shadhinmonzur18@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        toast('Opening your email app…', 'ok');
      } else {
        const text = `*New Contact Message from Website*%0A👤 *Name:* ${encodeURIComponent(name)}%0A📧 *Email:* ${encodeURIComponent(email)}%0A📝 *Subject:* ${encodeURIComponent(subject)}%0A💬 *Message:* ${encodeURIComponent(message)}`;
        window.open(`https://api.whatsapp.com/send?phone=8801973829988&text=${text}`, '_blank');
        toast('Opening WhatsApp with your message…', 'ok');
      }
      form.reset();
    });
  }

  // tells the inline head script that everything ran, so it keeps the animations on
  window.__smeReady = true;
})();
