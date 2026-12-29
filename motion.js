// Mișcarea BIGOS (2026–2027): undă de lumină + arc la apăsare, indicator care alunecă în bara de jos,
// „Din meniul BIGOS” care se derulează singur, lent, dar se poate trage oricând cu degetul.
// Totul se oprește pentru reduce-motion. Fără biblioteci.
(() => {
  const $ = id => document.getElementById(id);
  const RM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  // ---------- 0. telefon slab → mod ușor; animațiile continue doar cât se văd ----------
  // Nu ghicim după numărul de nuclee (iPhone-urile raportează puține, chiar și cele noi): măsurăm cadrele reale.
  const root = document.documentElement, LK = 'bigos-lite';
  let old = null; try { old = JSON.parse(localStorage.getItem(LK)); } catch (e) {}
  const setLite = on => { root.classList.toggle('lite', on); try { localStorage.setItem(LK, JSON.stringify({ on, t: Date.now() })); } catch (e) {} };
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) root.classList.add('lite');
  else {
    if (old && old.on) root.classList.add('lite');
    if (!old || Date.now() - old.t > 7 * 864e5) setTimeout(function probe() {
      if (document.hidden) { setTimeout(probe, 3000); return; }
      root.classList.remove('lite');
      const g = []; let last = 0;
      const f = t => { if (last) g.push(t - last); last = t; if (g.length < 80 && !document.hidden) requestAnimationFrame(f); else if (g.length >= 80) { g.sort((a, b) => a - b); setLite(g[60] > 42 || g[40] > 36); } };
      requestAnimationFrame(f);
    }, 2500);
  }
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('vis', e.isIntersecting)));
    document.querySelectorAll('.fest, .rest').forEach(el => io.observe(el));
  } else document.querySelectorAll('.fest, .rest').forEach(el => el.classList.add('vis'));

  // ---------- 1. apăsare: undă din punctul atins + revenire cu arc ----------
  const RIP = '.view button:not(:disabled), .view a[href], .view [role=button], .sheet button:not(:disabled), .prod button:not(:disabled)';
  const SPR = '.pill, .hc, .ho, .hcall, .acard, .ahome, .menu > button, .hi, .ga, .nwgo';
  const SKIP = '.wc .wth, input, select, textarea, .tg, .sw';
  document.addEventListener('pointerdown', e => {
    if (RM() || e.button > 0) return;
    const el = e.target.closest(RIP); if (!el || e.target.closest(SKIP)) return;
    const r = el.getBoundingClientRect(); if (r.width < 24 || r.height < 24) return;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const w = document.createElement('span'); w.className = 'rpl'; w.setAttribute('aria-hidden', 'true');
    const d = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
    const i = document.createElement('i'); i.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    w.appendChild(i); el.appendChild(w);
    const a = i.animate([{ transform: 'scale(.05)', opacity: .5 }, { transform: 'scale(.8)', opacity: .38, offset: .4 }, { transform: 'scale(1)', opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' });
    a.onfinish = a.oncancel = () => w.remove();
    // revenire elastică după ce ridici degetul (doar pe carduri și butoane mari)
    if (el.matches(SPR)) {
      const up = () => {
        removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true);
        if (el.isConnected) el.animate([{ transform: 'scale(.96)' }, { transform: 'scale(1.025)', offset: .45 }, { transform: 'scale(.995)', offset: .75 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
      };
      addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    }
  }, { passive: true });

  // ---------- 2. bara de jos: pastila galbenă alunecă sub fila activă ----------
  const nav = document.querySelector('.nav');
  if (nav) {
    const ind = document.createElement('span'); ind.className = 'nind'; ind.setAttribute('aria-hidden', 'true'); nav.prepend(ind);
    const place = first => {
      const bs = [...nav.querySelectorAll('button')], i = bs.findIndex(b => b.getAttribute('aria-current') === 'page');
      ind.style.opacity = i < 0 ? '0' : '1'; if (i < 0) return;
      const b = bs[i], x = b.offsetLeft + b.offsetWidth / 2 - 32;
      if (first || RM()) ind.style.transition = 'none'; else ind.style.transition = '';
      ind.style.transform = `translateX(${x}px)`;
      if (first) { ind.getBoundingClientRect(); ind.style.transition = ''; }
    };
    new MutationObserver(() => requestAnimationFrame(() => place(false))).observe(nav, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
    addEventListener('resize', () => place(true)); place(true);
  }

  // ---------- 3. „Din meniul BIGOS”: derulare automată lentă, în buclă, oprită cât timp îl atingi ----------
  const box = $('popular');
  if (box && !RM()) {
    const orig = [...box.children]; if (orig.length < 3) return;
    orig.forEach(c => { const k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.tabIndex = -1; box.appendChild(k); });
    const SPEED = 22; // pixeli pe secundă: lent, cât să observi produsele
    let pos = box.scrollLeft, last = 0, on = false, raf = 0;
    const half = () => (box.children[orig.length].offsetLeft - orig[0].offsetLeft) || box.scrollWidth / 2; // lungimea exactă a unei ture
    const home = () => { const v = $('v-acasa'); return v && !v.hidden && !document.hidden; };
    // fără „lipire” (scroll-snap) aici: se bătea cap în cap cu derularea automată pe unele telefoane
    box.style.scrollSnapType = 'none';
    // derulare continuă: nu se oprește niciodată; cât timp ții degetul pe panou, îl muți tu,
    // iar din clipa în care ridici degetul merge mai departe din locul unde l-ai lăsat
    // stări: 'auto' (mergem noi), 'touch' (degetul pe panou), 'coast' (alunecă din inerție după ce ridici degetul).
    // Regula de aur: nu ne luptăm niciodată cu degetul sau cu inerția – altfel panoul tremură.
    let mode = 'auto', mine = -1, quiet = 0, ramp = 1;
    const tick = t => {
      raf = 0; if (!on || !home()) { last = 0; return; }
      const dt = last ? Math.min(50, t - last) : 0; last = t;
      const sl = box.scrollLeft;
      if (mode === 'auto' && mine >= 0 && Math.abs(sl - mine) > 1.5) { mode = 'coast'; quiet = t; } // l-a mișcat altcineva
      if (mode === 'touch') { pos = sl; }
      else if (mode === 'coast') {
        if (Math.abs(sl - pos) > 0.5) { pos = sl; quiet = t; }
        if (t - quiet > 160) { mode = 'auto'; ramp = 0; mine = -1; } // inerția s-a oprit: pornim lin
      } else {
        ramp = Math.min(1, ramp + dt / 700);
        const e = ramp * ramp * (3 - 2 * ramp); // pornire lină (smoothstep)
        pos += SPEED * e * dt / 1000;
        if (pos >= half()) pos -= half();
        box.scrollLeft = pos; mine = box.scrollLeft;
      }
      raf = requestAnimationFrame(tick);
    };
    const run = () => { if (!raf && on) raf = requestAnimationFrame(tick); };
    box.addEventListener('touchstart', () => { mode = 'touch'; mine = -1; }, { passive: true });
    ['touchend', 'touchcancel'].forEach(ev => box.addEventListener(ev, () => { mode = 'coast'; quiet = performance.now(); pos = box.scrollLeft; }, { passive: true }));
    box.addEventListener('wheel', () => { mode = 'coast'; quiet = performance.now(); mine = -1; }, { passive: true });
    box.addEventListener('scrollend', () => { if (mode === 'coast') quiet = 0; }, { passive: true });
    box.addEventListener('scroll', () => {
      if (mode === 'touch') { if (box.scrollLeft >= half()) box.scrollLeft -= half(); else if (box.scrollLeft < 1) box.scrollLeft += half(); }
    }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { on = es[0].isIntersecting; run(); }).observe(box);
    else on = true;
    document.addEventListener('visibilitychange', run);
    const v = $('v-acasa'); if (v) new MutationObserver(run).observe(v, { attributes: true, attributeFilter: ['hidden'] });
    setInterval(run, 2000); // plasă de siguranță: dacă bucla s-a oprit din orice motiv, o repornim
    run();
  }
})();
