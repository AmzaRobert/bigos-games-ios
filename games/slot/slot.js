// BIGOS CASINO (păcănele): rezultatul fiecărei învârtiri vine de pe server (Supabase, funcția slot_spin),
// așa că punctele și jackpot-ul nu pot fi trișate din telefon.
(() => {
  const $ = i => document.getElementById(i);
  const CFG = window.BIGOS_CFG || {};
  const S = window.BigosSound || { sfx() {}, music() {}, duck() {} };
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  S.music('slot');
  addEventListener('pointerdown', () => S.loadClip && S.loadClip('jackpot.mp3'), { once: true, capture: true });

  const SYM = { bigos: 'img/bigos.webp', truffle: 'img/truffle.webp', burrito: 'img/burrito.webp', cartofib: 'img/cartofib.webp', mozza: 'img/mozza.webp', fries: 'img/fries.webp' };
  const NAMES = Object.keys(SYM);
  // simbol necunoscut (ex. adăugat pe server după versiunea asta) → logo BIGOS, nu imagine stricată
  const img = n => SYM[n] || SYM.bigos, nice = n => NICE[n] || 'BIGOS';
  var NICE = { bigos: 'BIGOS', truffle: 'Smash Truffle', burrito: 'Burrito', cartofib: 'Cartofi Bigos', mozza: 'Mozza Sticks', fries: 'Cartofi' };
  const COST = 5;
  // Varianta Google Play: casino-ul merge pe jetoane fără valoare, ținute doar pe telefon, fără coduri sau premii reale.
  const CHIPS = window.BIGOS_STORE === 'play', JP_CHIPS = 500, DAILY = 100;
  const unit = CHIPS ? 'jetoane' : 'puncte';
  const say = (t, good) => { const w = $('win'); w.textContent = t; w.classList.toggle('good', !!good); if (good) { w.style.animation = 'none'; void w.offsetWidth; w.style.animation = ''; } };
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // tabelul de câștiguri (la fel ca pe server)
  const PAY = [
    [['bigos', 'bigos', 'bigos'], CHIPS ? 'JACKPOT · ' + JP_CHIPS : 'JACKPOT', true],
    [['truffle', 'truffle', 'truffle'], '50 ' + unit],
    [['burrito', 'burrito', 'burrito'], '40 ' + unit],
    [['cartofib', 'cartofib', 'cartofib'], '30 ' + unit],
    [['mozza', 'mozza', 'mozza'], '20 ' + unit],
    [['fries', 'fries', 'fries'], '15 ' + unit],
    [['truffle', 'truffle'], '10 ' + unit],
    [['burrito', 'burrito'], '5 ' + unit, false, 'Oricare alte 2 la fel']
  ];
  $('pt').innerHTML = PAY.map(([s, t, j, note]) => `<div class="i">${note ? `<span class="any">${note}</span>` : s.map(n => `<img src="${img(n)}" alt="${nice(n)}">`).join('')}</div><b class="${j ? 'j' : ''}">${t}</b>`).join('');

  // ---------- role ----------
  const K = 12;
  const reels = [0, 1, 2].map(i => {
    const el = $('r' + i), strip = el.querySelector('.strip');
    const syms = Array.from({ length: K }, () => NAMES[Math.floor(Math.random() * NAMES.length)]);
    const r = { el, strip, syms, y: 0, h: 120, spinning: false, stopping: null };
    build(r); return r;
  });
  function build(r) {
    r.strip.innerHTML = r.syms.concat(r.syms).map(n => `<div class="sym"><img src="${img(n)}" alt="${nice(n)}"></div>`).join('');
    r.h = (r.el.clientHeight || 228) / 3;
    place(r);
  }
  function setSym(r, idx, n) {
    r.syms[idx] = n;
    const kids = r.strip.children;
    [idx, idx + K].forEach(k => { kids[k].innerHTML = `<img src="${img(n)}" alt="${nice(n)}">`; });
  }
  function place(r) { const T = K * r.h; const y = ((r.y % T) + T) % T; r.strip.style.transform = `translateY(${-y}px)`; }
  const SPEED = 2.4; // pixeli pe milisecundă
  let last = 0, raf = 0, tickT = 0;
  function frame(t) {
    const dt = Math.min(40, t - (last || t)); last = t;
    let any = false;
    for (const r of reels) {
      if (r.stopping) {
        const s = r.stopping, p = Math.min(1, (t - s.t0) / s.d);
        const e = 1 - Math.pow(1 - p, 3);
        r.y = s.y0 + (s.y1 - s.y0) * e + (p < 1 ? 0 : 0);
        if (p >= 1) { r.y = s.y1; r.stopping = null; r.spinning = false; S.sfx('stop'); if (s.done) s.done(); }
        else any = true;
      } else if (r.spinning) { r.y += SPEED * dt; any = true; }
      place(r);
    }
    if (any) raf = requestAnimationFrame(frame); else { raf = 0; last = 0; }
  }
  function startSpin() {
    reels.forEach(r => { r.spinning = true; r.stopping = null; r.el.classList.remove('hit'); });
    $('mach').classList.remove('win');
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    clearInterval(tickT); tickT = setInterval(() => S.sfx('reel'), 110);
  }
  function stopReel(r, n) {
    return new Promise(done => {
      const cur = Math.floor(r.y / r.h), target = cur + 4;   // rândul din mijloc
      setSym(r, ((target % K) + K) % K, n);
      const y1 = (target - 1) * r.h, dist = y1 - r.y;
      r.stopping = { y0: r.y, y1, t0: performance.now(), d: REDUCED ? 120 : Math.max(250, 3 * dist / SPEED), done };
      if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    });
  }

  // ---------- cont și puncte ----------
  const READY = !!(CFG.supabaseUrl && CFG.supabaseKey && window.supabase);
  const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const sb = READY ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'bigos-auth' }
  }) : null;
  let user = null, prof = null, bal = 0, busy = false;

  const KEYS = ['games', 'X', 'O', 'cpu', 'D', 'fb', 'fbg', 'xn', 'pX', 'pO'];
  const z = () => ({ games: 0, X: 0, O: 0, cpu: 0, D: 0, fb: 0, fbg: 0, xn: 0, pX: 0, pO: 0, fbBest: 0 });
  const num = o => { const r = z(); KEYS.concat('fbBest').forEach(k => r[k] = Math.max(0, +((o || {})[k]) || 0)); return r; };
  const gp = s => { s = num(s); return s.games * 10 + (s.X + s.O) * 5 + s.fb * 2; };

  // punctele câștigate în jocuri, dar încă netrimise în cont, se trimit înainte de joc
  async function syncStats() {
    const { data, error } = await sb.from('profiles').select('stats, spent, won, verified').eq('id', user.id).single();
    if (error) throw error;
    prof = data;
    const cloud = num(data.stats), local = num(LS.get('bigos-stats', {}));
    const base = num(LS.get('bigos-sync-base-' + user.id, {}));
    const out = z(); KEYS.forEach(k => out[k] = cloud[k] + Math.max(0, local[k] - base[k]));
    out.fbBest = Math.max(cloud.fbBest, local.fbBest);
    if (data.verified && KEYS.concat('fbBest').some(k => out[k] !== cloud[k])) {
      const r = await sb.from('profiles').update({ stats: out, updated_at: new Date().toISOString() }).eq('id', user.id);
      if (!r.error) {
        LS.set('bigos-stats', Object.assign(LS.get('bigos-stats', {}), out));
        LS.set('bigos-sync-base-' + user.id, out);
        prof.stats = out;
      }
    }
    LS.set('bigos-slot', { spent: prof.spent || 0, won: prof.won || 0 });
    bal = Math.max(0, gp(prof.stats) - (prof.spent || 0) + (prof.won || 0));
  }

  function showBal() { $('bal').textContent = CHIPS || (user && prof && prof.verified) ? bal : '–'; }
  function canSpin() { $('spin').disabled = busy || (!DEMO && (CHIPS ? bal < COST : (!(user && prof && prof.verified) || bal < COST))); }
  function need(html) { $('need').innerHTML = html; $('need').hidden = !html; }
  const ACC = '<a class="pill r" href="../../index.html#cont">Intră în cont</a>';

  // ---------- jetoane (varianta Google Play) ----------
  function chipsLoad() {
    const c = LS.get('bigos-chips', null), today = new Date().toDateString();
    if (!c) { LS.set('bigos-chips', { n: 500, day: today }); return 500; }
    if (c.day !== today) { c.n = Math.max(c.n, DAILY); c.day = today; LS.set('bigos-chips', c); } // în fiecare zi, minim 100 de jetoane gratuite
    return c.n;
  }
  function chipsSave() { const c = LS.get('bigos-chips', {}); c.n = bal; c.day = c.day || new Date().toDateString(); LS.set('bigos-chips', c); }
  // aceleași șanse ca pe server
  function chipsSpin() {
    const r = Math.random(), pick = a => a[Math.floor(Math.random() * a.length)];
    const tri = n => [n, n, n];
    let sy, prize = 0, jackpot = false;
    if (r < .005) { jackpot = true; prize = JP_CHIPS; sy = tri('bigos'); }
    else if (r < .013) { prize = 50; sy = tri('truffle'); }
    else if (r < .025) { prize = 40; sy = tri('burrito'); }
    else if (r < .045) { prize = 30; sy = tri('cartofib'); }
    else if (r < .075) { prize = 20; sy = tri('mozza'); }
    else if (r < .115) { prize = 15; sy = tri('fries'); }
    else if (r < .265) {
      const a = r < .165 ? (prize = 10, 'truffle') : (prize = 5, pick(['burrito', 'cartofib', 'mozza', 'fries']));
      sy = tri(a); sy[Math.floor(Math.random() * 3)] = pick(NAMES.filter(x => x !== a));
    } else sy = NAMES.slice().sort(() => Math.random() - .5).slice(0, 3);
    return { symbols: sy, prize: jackpot ? 0 : prize, chips: prize, jackpot, code: null };
  }
  if (CHIPS) {
    $('balL').textContent = 'jetoanele tale'; $('costL').textContent = 'jetoane / învârtire'; $('spinL').textContent = COST + ' jetoane';
    $('ptNote').textContent = `Jetoanele sunt doar pentru distracție: nu au valoare, nu se cumpără, nu se schimbă pe bani, produse sau reduceri și nu se pot transfera. Primești ${DAILY} de jetoane gratuite în fiecare zi. Șansa la jackpot: 0,5%.`;
    $('ptsCard').hidden = true;
    document.querySelector('#jp .box').innerHTML = `<img src="img/bigos.webp" alt=""><h2>Jackpot!</h2><div class="code">+${JP_CHIPS}</div><p>jetoane câștigate!</p><button class="pill r" id="jpOk" style="width:100%;margin-top:10px">Super!</button>`;
  }

  async function boot() {
    if (CHIPS) { bal = chipsLoad(); need(bal < COST ? lowHtml() : ''); showBal(); canSpin(); return; }
    if (!READY) { need('<img src="../../assets/logo.png" alt=""><p>BIGOS CASINO merge doar cu cont BIGOS, care se activează în curând.</p>'); return; }
    try {
      const { data } = await sb.auth.getSession();
      user = data.session ? data.session.user : null;
      if (!user) { need(`<img src="../../assets/logo.png" alt=""><p><b>Ai nevoie de cont BIGOS ca să joci.</b> Punctele și codurile câștigate se păstrează în cont.</p>${ACC}`); showBal(); canSpin(); return; }
      await syncStats();
      if (!prof.verified) need(`<p><b>Mai ai un pas:</b> verifică-ți emailul cu codul primit, apoi revino aici.</p>${ACC}`);
      else if (bal < COST) need(lowHtml());
      else need('');
      jackpotLock();
    } catch (e) { need('<p>Nu e conexiune la internet. Încearcă din nou.</p>'); }
    showBal(); canSpin();
  }
  const lowHtml = () => CHIPS ? `<p><b>Ai rămas fără jetoane.</b> Mâine primești din nou ${DAILY} de jetoane gratuite.</p>` : `<p><b>Nu mai ai destule puncte (o învârtire costă 5).</b> Joacă Flappy Burger sau X și 0 ca să strângi puncte, apoi revino.</p><div style="display:grid;gap:10px"><a class="pill r" href="../flappy/index.html">Flappy Burger</a><a class="pill w" href="../xo/index.html">X și 0</a></div>`;

  // jackpot: o singură dată la 30 de zile pe cont (regula e pe server; aici doar o afișăm)
  async function jackpotLock() {
    try {
      const { data } = await sb.from('vouchers').select('created_at').is('reward_id', null).order('created_at', { ascending: false }).limit(1);
      const last = data && data[0] ? Date.parse(data[0].created_at) : 0, next = last + 30 * 864e5;
      if (last && next > Date.now()) say('Jackpot din nou de pe ' + new Date(next).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' }));
    } catch (e) {}
  }

  function err(e) {
    const m = String((e && (e.message || e.details)) || e || '');
    if (/not_enough_points/.test(m)) return 'Nu ai destule puncte.';
    if (/not_verified|not_signed_in|JWT/i.test(m)) return 'Intră din nou în cont și încearcă iar.';
    if (/fetch|network/i.test(m)) return 'Nu e conexiune la internet.';
    return 'Ceva n-a mers. Încearcă din nou.';
  }

  async function spin() {
    if (busy || (!DEMO && bal < COST)) return;
    busy = true; canSpin(); say('Mult noroc!');
    if (!DEMO) { bal -= COST; showBal(); if (CHIPS) chipsSave(); } S.sfx('lever'); S.duck(true);
    startSpin();
    const t0 = performance.now();
    let res = null, fail = null;
    try {
      if (DEMO) res = demoSpin();
      else if (CHIPS) res = chipsSpin();
      else { const r = await sb.rpc('slot_spin'); if (r.error) throw r.error; res = r.data; }
    } catch (e) { fail = e; }
    const wait = Math.max(0, (REDUCED ? 200 : 900) - (performance.now() - t0));
    await new Promise(r => setTimeout(r, wait));
    if (fail) {
      // învârtirea nu s-a făcut: punctele nu s-au scăzut
      bal += COST; showBal();
      for (let i = 0; i < 3; i++) await stopReel(reels[i], reels[i].syms[(Math.floor(reels[i].y / reels[i].h) + 4) % K]);
      clearInterval(tickT); S.duck(false);
      say(err(fail)); busy = false; canSpin(); return;
    }
    for (let i = 0; i < 3; i++) { await stopReel(reels[i], res.symbols[i]); if (!REDUCED) await new Promise(r => setTimeout(r, 120)); }
    clearInterval(tickT); S.duck(false);
    if (!DEMO && CHIPS) { bal += res.chips; chipsSave(); showBal(); }
    else if (!DEMO) { bal = res.balance; showBal(); LS.set('bigos-slot', { spent: res.spent, won: res.won }); }
    const sy = res.symbols;
    const three = sy[0] === sy[1] && sy[1] === sy[2];
    if (res.prize > 0 || res.jackpot) {
      const top = sy.find(n => sy.filter(x => x === n).length >= 2);
      reels.forEach((r, i) => r.el.classList.toggle('hit', sy[i] === top));
      $('mach').classList.add('win');
      if (three) pop3d(sy[0], res.jackpot);
    }
    if (res.jackpot) {
      say('JACKPOT!', true);
      if (!CHIPS) { $('jpCode').textContent = res.code || '——'; window.BIGOS_TIMER && BIGOS_TIMER.mount($('jpTm')); }
      S.jackpot && S.jackpot('jackpot.mp3'); fire(9000); confetti(6000);
      if (navigator.vibrate) try { navigator.vibrate([200, 80, 200, 80, 500]); } catch (e) {}
      setTimeout(() => { $('jp').hidden = false; }, 1600);
    } else if (res.prize > 0) {
      say(`Câștig: +${res.prize} ${unit}!`, true);
      S.sfx(three ? 'bigwin' : 'coin'); if (res.prize >= 30) confetti(1800);
    } else {
      say('Nimic de data asta. Mai încearcă!'); S.sfx('nope');
    }
    if (!DEMO && bal < COST && !res.jackpot) need(lowHtml()); else need('');
    busy = false; canSpin();
  }

  // ---------- mod demo (pentru prezentări): 5 atingeri pe logo-ul de sus ----------
  // Învârtirile din demo nu folosesc puncte, nu trec prin server și nu dau vouchere reale.
  let DEMO = false, demoI = 0, taps = 0, tapT = 0;
  const DEMO_SEQ = [['bigos', 'bigos', 'bigos', 0, true], ['truffle', 'truffle', 'truffle', 50], ['burrito', 'burrito', 'burrito', 40], ['mozza', 'fries', 'cartofib', 0], ['cartofib', 'cartofib', 'cartofib', 30], ['truffle', 'truffle', 'mozza', 10]];
  function demoSpin() {
    const [a, b, c, prize, jp] = DEMO_SEQ[demoI++ % DEMO_SEQ.length];
    return { symbols: [a, b, c], prize, jackpot: !!jp, code: jp ? 'DEMO00' : null };
  }
  document.querySelector('.crown img').addEventListener('click', () => {
    clearTimeout(tapT); tapT = setTimeout(() => taps = 0, 1500);
    if (++taps < 5) return;
    taps = 0; DEMO = !DEMO; demoI = 0;
    say(DEMO ? 'Mod demo pornit: învârtiri gratuite, fără premii reale' : 'Mod demo oprit', DEMO);
    canSpin();
  });
  $('spin').onclick = spin;
  $('jp').addEventListener('click', e => { if (e.target.id === 'jpOk') $('jp').hidden = true; });

  // ---------- 3 la fel: simbolurile ies din ecran în 3D și se învârt ----------
  function pop3d(n, big) {
    if (REDUCED) return;
    const m = $('mach'), mr = m.getBoundingClientRect();
    reels.forEach((r, i) => {
      const rr = r.el.getBoundingClientRect();
      const d = document.createElement('div'); d.className = 'p3d' + (big ? ' big' : '');
      d.style.left = (rr.left - mr.left) + 'px'; d.style.top = (rr.top - mr.top + rr.height / 3) + 'px'; d.style.width = rr.width + 'px'; d.style.height = (rr.height / 3) + 'px';
      d.style.animationDelay = (i * 120) + 'ms';
      d.innerHTML = `<img src="${img(n)}" alt="">`;
      m.append(d);
      setTimeout(() => d.remove(), big ? 4200 : 2600);
    });
  }

  // ---------- foc la jackpot (burgerii și aparatul iau foc) ----------
  function fire(ms) {
    if (REDUCED) return;
    const c = $('fire'), g = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.hidden = false; document.body.classList.add('onfire');
    const P = [], end = performance.now() + ms;
    const src = () => {
      const m = $('mach').getBoundingClientRect();
      const pts = [];
      reels.forEach(r => { const b = r.el.getBoundingClientRect(); if (Math.random() < .5) pts.push([b.left + Math.random() * b.width, b.top + b.height * (.45 + Math.random() * .45), 1]); });
      const t = Math.random();
      if (t < .25) pts.push([m.left + Math.random() * m.width, m.top + 6, 1]);
      else if (t < .45) pts.push([m.left + 4, m.top + Math.random() * m.height, .9]);
      else if (t < .65) pts.push([m.right - 4, m.top + Math.random() * m.height, .9]);
      else pts.push([Math.random() * innerWidth, innerHeight + 10, 1.6]);
      return pts;
    };
    (function f(t) {
      const on = t < end;
      if (on) for (let k = 0; k < 4; k++) src().forEach(([x, y, s]) => P.push({ x, y, vx: (Math.random() - .5) * .8, vy: -1.5 - Math.random() * 2.5 * s, r: (10 + Math.random() * 16) * s, life: 1 }));
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, innerWidth, innerHeight);
      g.globalCompositeOperation = 'lighter';
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.x += p.vx + Math.sin((t + i * 40) / 180) * .4; p.y += p.vy; p.life -= .022; p.r *= .985;
        if (p.life <= 0) { P.splice(i, 1); continue; }
        const a = p.life, col = a > .85 ? '255,220,120' : a > .55 ? '255,140,20' : a > .3 ? '235,70,10' : '120,30,10';
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        gr.addColorStop(0, `rgba(${col},${.32 * a})`); gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill();
      }
      if (on || P.length) requestAnimationFrame(f);
      else { g.clearRect(0, 0, innerWidth, innerHeight); c.hidden = true; document.body.classList.remove('onfire'); }
    })(performance.now());
  }

  // ---------- confetti ----------
  function confetti(ms) {
    if (REDUCED) return;
    const c = $('cf'), g = c.getContext('2d'), dpr = devicePixelRatio || 1;
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; g.scale(dpr, dpr);
    const cols = ['#ffc72c', '#da291c', '#fff', '#ff8a00', '#27160a'];
    const P = Array.from({ length: 140 }, () => ({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .5, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 3, r: Math.random() * 6, s: 5 + Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)] }));
    const end = performance.now() + ms;
    (function f(t) {
      g.clearRect(0, 0, innerWidth, innerHeight);
      P.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .04; p.r += .1; if (p.y > innerHeight + 20 && t < end - 800) { p.y = -10; p.vy = 2; } g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); });
      if (t < end) requestAnimationFrame(f); else g.clearRect(0, 0, innerWidth, innerHeight);
    })(performance.now());
  }

  addEventListener('resize', () => reels.forEach(r => { const k = r.y / r.h; r.h = (r.el.clientHeight || 228) / 3; r.y = k * r.h; place(r); }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy && user) boot(); });
  boot();
})();
