// Flappy Burger — burger cu aripioare printre cartofi pai, pe o stradă din oraș.
(() => {
  const $ = i => document.getElementById(i);
  const cv = $('cv'), cx = cv.getContext('2d'), stage = $('stage');
  const H = 640, GROUND = 78;            // înălțimea logică a lumii și a trotuarului
  let W = 360, S = 1, DPR = 1;

  // ---------- stare ----------
  const SND = window.BigosSound || { sfx() {}, music() {}, duck() {} };
  SND.music('flappy');
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = { mode: 'ready', t: 0, y: 280, vy: 0, rot: 0, flap: 0, pipes: [], score: 0, scroll: 0, shake: 0, flash: 0, puffs: [], crumbs: [], floats: [], sq: 0 };
  const BEST_K = 'bigos-flappy-best';
  let best = +(localStorage.getItem(BEST_K) || 0) || 0;
  try { const s = JSON.parse(localStorage.getItem('bigos-stats')) || {}; best = Math.max(best, +s.fbBest || 0); } catch (e) {}
  const BX = () => Math.min(W * 0.3, 130), BR = 23;

  // ---------- fundal street style (desenat o dată, apoi derulat) ----------
  const layers = {};
  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w * DPR); c.height = Math.ceil(h * DPR); const g = c.getContext('2d'); g.scale(DPR, DPR); return [c, g]; }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function buildSky() {
    const [c, g] = mk(W, H);
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#1d1035'); gr.addColorStop(.45, '#6b1f4f'); gr.addColorStop(.75, '#e2532b'); gr.addColorStop(1, '#ffb347');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    seed = 3; g.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * H * .35, r = rnd() * 1.3 + .3; g.globalAlpha = .3 + rnd() * .7; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    const m = g.createRadialGradient(W * .78, H * .2, 4, W * .78, H * .2, 70); m.addColorStop(0, 'rgba(255,240,200,1)'); m.addColorStop(.35, 'rgba(255,220,150,.9)'); m.addColorStop(.36, 'rgba(255,200,120,.25)'); m.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = m; g.fillRect(0, 0, W, H);
    layers.sky = c;
  }
  // siluete de blocuri cu ferestre aprinse
  function buildCity(key, base, color, win, minH, maxH, tw) {
    const [c, g] = mk(tw, H); seed = key.length * 97 + 11;
    let x = 0;
    while (x < tw) {
      const w = 40 + rnd() * 60, h = minH + rnd() * (maxH - minH), y = base - h;
      g.fillStyle = color; g.fillRect(x, y, w + 1, h + 1);
      if (rnd() > .6) { g.fillRect(x + w * .3, y - 16, 4, 16); }
      if (rnd() > .7) { g.fillRect(x + w * .55, y - 10, w * .3, 10); }
      for (let wy = y + 10; wy < base - 10; wy += 14) for (let wx = x + 7; wx < x + w - 8; wx += 11) {
        if (rnd() > .62) { g.fillStyle = win[(rnd() * win.length) | 0]; g.fillRect(wx, wy, 5, 7); }
      }
      g.fillStyle = color; x += w + 2 + rnd() * 6;
    }
    layers[key] = c; layers[key + 'W'] = tw;
  }
  // zid de cărămidă cu graffiti, neon BIGOS și stâlpi
  function buildWall() {
    const tw = 720, top = H - GROUND - 170, h = 170;
    const [c, g] = mk(tw, H); seed = 99;
    const base = g.createLinearGradient(0, top, 0, top + h); base.addColorStop(0, '#5a2a22'); base.addColorStop(1, '#3a1914');
    g.fillStyle = base; g.fillRect(0, top, tw, h);
    for (let row = 0, y = top; y < top + h; row++, y += 14) for (let x = (row % 2) * -15; x < tw; x += 30) {
      const v = 70 + rnd() * 30; g.fillStyle = `rgb(${v + 40},${v * .45},${v * .35})`; g.fillRect(x + 1, y + 1, 28, 12);
    }
    g.fillStyle = 'rgba(20,8,6,.35)'; g.fillRect(0, top, tw, h);
    // graffiti
    const tags = [['BIGOS', '#ffc72c', '#da291c', 20, 52], ['SMASH', '#3ee8c4', '#1a1446', 190, 44], ['YUM!', '#ff4fa3', '#2a0b1e', 330, 48], ['CRAIOVA', '#9cf04a', '#12301a', 450, 38], ['BIGOS', '#ff7a1a', '#2a1200', 600, 46]];
    tags.forEach(([t, f, o, x, s], i) => {
      g.save(); g.translate(x, top + 40 + (i % 2) * 58); g.rotate((i % 2 ? 1 : -1) * .08);
      g.font = `900 ${s}px "Arial Black", Impact, sans-serif`; g.lineJoin = 'round';
      g.lineWidth = 10; g.strokeStyle = '#fff'; g.strokeText(t, 0, 0);
      g.lineWidth = 6; g.strokeStyle = o; g.strokeText(t, 0, 0);
      const gr = g.createLinearGradient(0, -s, 0, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, f); gr.addColorStop(1, f);
      g.fillStyle = gr; g.fillText(t, 0, 0);
      g.fillStyle = f; for (let k = 0; k < 4; k++) { g.globalAlpha = .7; g.fillRect(8 + k * s * .7 + rnd() * 10, 2, 2.5, 6 + rnd() * 16); } g.globalAlpha = 1;
      g.restore();
    });
    // stropi de spray
    for (let i = 0; i < 120; i++) { g.fillStyle = ['#ffc72c', '#ff4fa3', '#3ee8c4', '#fff'][i % 4]; g.globalAlpha = .35; g.beginPath(); g.arc(rnd() * tw, top + rnd() * h, rnd() * 2, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // streașină și stâlpi de iluminat
    g.fillStyle = '#241009'; g.fillRect(0, top - 6, tw, 8);
    [140, 500].forEach(px => {
      g.fillStyle = '#1b1b22'; g.fillRect(px, top - 120, 6, 120 + h);
      g.fillRect(px - 26, top - 120, 32, 5);
      const l = g.createRadialGradient(px - 22, top - 112, 2, px - 22, top - 112, 60); l.addColorStop(0, 'rgba(255,230,150,.9)'); l.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = l; g.fillRect(px - 90, top - 170, 140, 140);
      g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(px - 22, top - 112, 5, 0, 7); g.fill();
    });
    layers.wall = c; layers.wallW = tw;
  }
  function buildGround() {
    const tw = 96, [c, g] = mk(tw, GROUND); const y0 = 0;
    g.fillStyle = '#8f8a86'; g.fillRect(0, y0, tw, 16);                 // bordură
    g.fillStyle = '#b8b2ac'; g.fillRect(0, y0, tw, 5);
    g.fillStyle = '#6e6964'; for (let x = 0; x < tw; x += 48) g.fillRect(x, y0 + 5, 2, 11);
    g.fillStyle = '#2b2a30'; g.fillRect(0, y0 + 16, tw, GROUND - 16);   // asfalt
    g.fillStyle = '#ffc72c'; g.fillRect(10, y0 + 44, 44, 6);            // marcaj
    g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 30; i++) g.fillRect((i * 37) % tw, y0 + 20 + (i * 13) % 50, 2, 2);
    layers.ground = c; layers.groundW = tw;
  }

  // ---------- cartofi pai (sprite cu vârfurile sus) ----------
  const PW = 74;
  function buildFries() {
    const h = H + 40, [c, g] = mk(PW, h); seed = 5;
    const n = 7, fw = PW / n + 2;
    for (let i = 0; i < n; i++) {
      const x = i * (PW / n) - 1, top = 4 + rnd() * 18;
      const gr = g.createLinearGradient(x, 0, x + fw, 0);
      gr.addColorStop(0, '#d98b16'); gr.addColorStop(.35, '#ffd35a'); gr.addColorStop(.7, '#f5b52e'); gr.addColorStop(1, '#c97810');
      g.fillStyle = gr; g.beginPath(); g.roundRect(x, top, fw, h, [5, 5, 0, 0]); g.fill();
      g.fillStyle = 'rgba(160,80,0,.55)'; g.fillRect(x, top + 2, fw, 3);            // vârf rumenit
      g.strokeStyle = 'rgba(110,55,0,.35)'; g.lineWidth = 1; g.strokeRect(x + .5, top + .5, fw - 1, h);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + fw * .3, top + 8, 2, h);
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(140,70,0,.25)'; g.fillRect(x + 2 + rnd() * (fw - 5), top + 20 + rnd() * h, 2, 2); }
    }
    layers.fries = c;
    // cutia roșie BIGOS (pentru capătul de la sol)
    const bh = 84, [b, q] = mk(PW + 20, bh);
    const bg = q.createLinearGradient(0, 0, PW + 20, 0); bg.addColorStop(0, '#a51d12'); bg.addColorStop(.4, '#e83224'); bg.addColorStop(1, '#a51d12');
    q.fillStyle = bg; q.beginPath(); q.moveTo(0, 0); q.lineTo(PW + 20, 0); q.lineTo(PW + 12, bh); q.lineTo(8, bh); q.closePath(); q.fill();
    q.fillStyle = '#ffc72c'; q.fillRect(0, 0, PW + 20, 7);
    q.fillStyle = '#ffc72c'; q.font = '700 26px Oswald, Impact, sans-serif'; q.textAlign = 'center'; q.fillText('BIGOS', (PW + 20) / 2, 50);
    q.font = '800 10px Nunito, sans-serif'; q.fillStyle = '#fff'; q.fillText('CARTOFI', (PW + 20) / 2, 66);
    layers.box = b; layers.boxH = bh;
  }
  function buildBurger() {
    const w = 64, h = 56, [c, g] = mk(w, h); g.translate(w / 2, h / 2); g.lineJoin = 'round';
    const O = '#4a2408';
    // chiflă jos
    let gr = g.createLinearGradient(0, 10, 0, 24); gr.addColorStop(0, '#f0a243'); gr.addColorStop(1, '#b8661c');
    g.fillStyle = gr; g.strokeStyle = O; g.lineWidth = 2.2;
    g.beginPath(); g.roundRect(-26, 11, 52, 13, [3, 3, 10, 10]); g.fill(); g.stroke();
    // carne
    gr = g.createLinearGradient(0, 2, 0, 13); gr.addColorStop(0, '#7a3a17'); gr.addColorStop(1, '#4a1f0b');
    g.fillStyle = gr; g.beginPath(); g.roundRect(-28, 2, 56, 11, 6); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,180,120,.35)'; for (let i = -22; i < 24; i += 7) g.fillRect(i, 5, 3, 1.5);
    // cașcaval topit
    g.fillStyle = '#ffcc1f'; g.beginPath(); g.moveTo(-27, 1); g.lineTo(27, 1); g.lineTo(25, 4); g.lineTo(16, 4); g.lineTo(13, 10); g.lineTo(10, 4); g.lineTo(-8, 4); g.lineTo(-11, 9); g.lineTo(-14, 4); g.lineTo(-25, 4); g.closePath(); g.fill(); g.strokeStyle = '#c98a00'; g.lineWidth = 1.2; g.stroke();
    // salată
    g.fillStyle = '#5fcf3a'; g.strokeStyle = '#2f7d1a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-29, 0);
    for (let x = -29; x <= 29; x += 6) g.quadraticCurveTo(x + 3, 4, x + 6, -1); g.lineTo(29, -3); g.lineTo(-29, -3); g.closePath(); g.fill(); g.stroke();
    // roșie
    g.fillStyle = '#e8402a'; g.beginPath(); g.roundRect(-24, -5, 48, 4, 2); g.fill();
    // chiflă sus
    gr = g.createRadialGradient(-8, -20, 2, 0, -12, 34); gr.addColorStop(0, '#ffc874'); gr.addColorStop(.6, '#ec9a3a'); gr.addColorStop(1, '#b8611a');
    g.fillStyle = gr; g.strokeStyle = O; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(-28, -4); g.bezierCurveTo(-28, -30, 28, -30, 28, -4); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff6dc'; [[-14, -16], [-4, -21], [7, -19], [16, -13], [-20, -9], [2, -12], [11, -9], [-9, -9]].forEach(([x, y], i) => { g.save(); g.translate(x, y); g.rotate(i * .7); g.beginPath(); g.ellipse(0, 0, 2.2, 1.1, 0, 0, 7); g.fill(); g.restore(); });
    // ochi + zâmbet (Zâmbește!)
    g.fillStyle = '#fff'; g.beginPath(); g.arc(14, -12, 5, 0, 7); g.fill(); g.strokeStyle = O; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#27160a'; g.beginPath(); g.arc(15.5, -12, 2.3, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(16.3, -13, .8, 0, 7); g.fill();
    g.strokeStyle = '#27160a'; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); g.arc(17, -7, 4, .3, 1.5); g.stroke();
    layers.burger = c;
  }
  function build() { buildBurger(); buildSky(); buildCity('far', H - GROUND - 160, '#2a1640', ['#ffd86b', '#ff9e5e', '#6fe3ff'], 90, 230, 640); buildCity('near', H - GROUND - 150, '#170c22', ['#ffe27a', '#ffb347'], 60, 170, 560); buildWall(); buildGround(); }

  function resize() {
    const r = stage.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    S = r.height / H; W = Math.max(300, r.width / S);
    cv.width = Math.round(r.width * DPR); cv.height = Math.round(r.height * DPR);
    sprites = {}; build(); draw();
  }

  // ---------- joc ----------
  const GRAV = .42, FLAP = -7.6, MAXV = 10;
  const speed = () => 2.6 + Math.min(1.1, st.score * .035);
  const gap = () => Math.max(138, 172 - st.score * 1.2);
  function reset() {
    st.mode = 'ready'; st.y = (H - GROUND) * .42; st.vy = 0; st.rot = 0; st.pipes = []; st.score = 0; st.shake = 0; st.flash = 0; st.puffs = []; st.crumbs = []; st.floats = []; st.sq = 0; st.next = W + 60;
    $('over').hidden = true; $('pause').hidden = true; $('start').hidden = false;
  }
  function flap() {
    if (st.mode === 'over') return;
    if (st.mode === 'pause') { resume(); return; }
    if (st.mode === 'ready') { st.mode = 'play'; $('start').hidden = true; SND.duck(false); }
    st.vy = FLAP; st.flap = 1; SND.sfx('flap');
    for (let i = 0; i < 4; i++) st.puffs.push({ x: BX() - 18, y: st.y + 6, vx: -1 - Math.random() * 1.5, vy: Math.random() * 1.6 - .2, life: 1 });
  }
  // ---------- pauză când aplicația pleacă din față; revine cu 3-2-1 ----------
  let cntT = 0;
  function pause() {
    if (st.mode !== 'play' && st.mode !== 'pause') return;
    clearTimeout(cntT); cntT = 0; st.mode = 'pause'; SND.duck(true);
    $('pN').hidden = true; $('pH').hidden = false; $('pause').hidden = false;
  }
  function resume() {
    if (cntT) return;
    let n = 3; const show = () => { $('pN').textContent = n; };
    $('pH').hidden = true; $('pN').hidden = false; show();
    const tick = () => {
      if (--n > 0) { show(); cntT = setTimeout(tick, 650); return; }
      cntT = 0; $('pause').hidden = true; st.vy = 0; acc = 0; st.mode = 'play'; SND.duck(false);   // pornește din loc, fără cădere bruscă
    };
    cntT = setTimeout(tick, 650);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('pagehide', pause);
  document.addEventListener('pause', pause);   // evenimentul Capacitor de pe telefon

  function addPipe() {
    const g = gap(), minTop = 70, maxTop = H - GROUND - g - 80;
    const top = minTop + Math.random() * (maxTop - minTop);
    st.pipes.push({ x: W + 10, top, bot: top + g, passed: false, v1: Math.random() < .5 ? 0 : 1, v2: Math.random() < .5 ? 0 : 1, f1: Math.random() < .5, f2: Math.random() < .5 });
  }
  function hit() {
    const x = BX(), y = st.y, r = BR - 3;
    if (y + r >= H - GROUND) return true;
    if (y - r < -40) return true;
    for (const p of st.pipes) {
      if (x + r < p.x + 4 || x - r > p.x + PW - 4) continue;
      if (y - r < p.top || y + r > p.bot) return true;
    }
    return false;
  }
  function die() {
    st.mode = 'over'; st.shake = REDUCED ? 0 : 14; st.flash = REDUCED ? 0 : 1; st.sq = 1;
    // firimituri de chiflă și susan la impact (genjutsu: „juice”)
    const CR = ['#f0a243', '#ec9a3a', '#fff6dc', '#5fcf3a', '#ffcc1f', '#b8661c'];
    for (let i = 0; i < (REDUCED ? 0 : 18); i++) { const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 4; st.crumbs.push({ x: BX(), y: st.y, vx: Math.cos(a) * v - 1, vy: Math.sin(a) * v - 3, r: 1.5 + Math.random() * 2.5, c: CR[i % CR.length], rot: Math.random() * 6, life: 1 }); }
    SND.sfx('hit'); SND.sfx('fall'); SND.duck(true);
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    const isNew = st.score > best; best = Math.max(best, st.score);
    try { localStorage.setItem(BEST_K, best); } catch (e) {}
    let s = { games: 0, X: 0, O: 0, cpu: 0, D: 0 };
    try { Object.assign(s, JSON.parse(localStorage.getItem('bigos-stats')) || {}); } catch (e) {}
    s.fbg = (+s.fbg || 0) + 1; s.fb = (+s.fb || 0) + st.score; s.fbBest = Math.max(+s.fbBest || 0, best);
    try { localStorage.setItem('bigos-stats', JSON.stringify(s)); } catch (e) {}
    setTimeout(() => {
      countUp($('oS'), st.score); $('oB').textContent = best;
      $('oP').textContent = '+' + (st.score * 2) + ' puncte BIGOS';
      $('nb').innerHTML = isNew && st.score > 0 ? '<span class="new">Record nou!</span>' : '';
      $('over').hidden = false;
      SND.sfx(isNew && st.score > 0 ? 'record' : 'over');
    }, 650);
  }
  function countUp(el, n) {
    if (REDUCED || n <= 1) { el.textContent = n; return; }
    const t0 = performance.now(), d = Math.min(900, 300 + n * 25);
    const tick = now => { const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(n * e); if (k < 1) requestAnimationFrame(tick); };
    el.textContent = 0; requestAnimationFrame(tick);
  }
  function step() {
    st.t++;
    st.flap = Math.max(0, st.flap - .08);
    if (st.mode !== 'over' || st.y < H - GROUND - BR) st.scroll += st.mode === 'over' ? 0 : speed();
    if (st.mode === 'ready') { st.y = (H - GROUND) * .42 + Math.sin(st.t / 12) * 8; st.rot = 0; }
    if (st.mode === 'play' || st.mode === 'over') {
      st.vy = Math.min(MAXV, st.vy + GRAV); st.y += st.vy;
      const target = Math.max(-.45, Math.min(1.05, st.vy / 9));
      st.rot += (target - st.rot) * .18;
      if (st.y > H - GROUND - BR + 3) { st.y = H - GROUND - BR + 3; st.vy = 0; }
    }
    if (st.mode === 'play') {
      const v = speed();
      st.next -= v; if (st.next <= 0) { addPipe(); st.next = 205 + Math.random() * 30; }
      st.pipes.forEach(p => { p.x -= v; if (!p.passed && p.x + PW < BX() - BR) { p.passed = true; st.score++; st.pop = 1; SND.sfx('point'); if (!REDUCED) st.floats.push({ x: BX() + 26, y: st.y - 30, life: 1 }); } });
      st.pipes = st.pipes.filter(p => p.x > -PW - 30);
      if (hit()) die();
    }
    st.puffs.forEach(p => { p.x += p.vx; p.y += p.vy; p.life -= .045; }); st.puffs = st.puffs.filter(p => p.life > 0);
    st.crumbs.forEach(c => { c.x += c.vx; c.y += c.vy; c.vy += .35; c.vx *= .98; c.rot += .2; c.life -= .018; if (c.y > H - GROUND - 2) { c.y = H - GROUND - 2; c.vy *= -.35; c.vx *= .7; } }); st.crumbs = st.crumbs.filter(c => c.life > 0);
    st.floats.forEach(f => { f.y -= 1.1; f.life -= .025; }); st.floats = st.floats.filter(f => f.life > 0);
    st.sq = Math.max(0, st.sq - .07);
    st.shake *= .85; st.flash *= .88; st.pop = Math.max(0, (st.pop || 0) - .06);
  }

  // ---------- desen ----------
  function tile(img, tw, off, y, h) {
    let x = -((off % tw) + tw) % tw;
    for (; x < W; x += tw) cx.drawImage(img, x, y, tw, h);
  }
  // fiecare obstacol = un singur cartof pai (poză reală), cu vârful spre gol
  const FRY = ['img/fry1.webp', 'img/fry2.webp'].map(src => { const im = new Image(); im.src = src; return im; });
  const BURGER = new Image(); BURGER.src = 'img/burger.webp';
  // umbrele se desenează o singură dată (shadowBlur la fiecare cadru e greu pentru telefoanele slabe)
  let sprites = {};
  const PAD = 16;
  function sprite(key, img, w, h, ox, only) {
    if (sprites[key]) return sprites[key];
    const k = DPR * S, c = document.createElement('canvas'), pw = w + 2 * PAD, ph = h + 2 * PAD;
    c.width = Math.ceil(pw * k); c.height = Math.ceil(ph * k);
    const g = c.getContext('2d'), far = only ? c.width * 2 : 0;
    g.shadowColor = only ? 'rgba(0,0,0,.35)' : 'rgba(0,0,0,.45)'; g.shadowBlur = only ? 8 : 10; g.shadowOffsetX = ox + far;
    g.setTransform(c.width / pw, 0, 0, c.height / ph, -far, 0);
    g.drawImage(img, PAD, PAD, w, h);
    return sprites[key] = c;
  }
  function oneFry(img, x, tipY, len, down, flip) {
    if (!img.complete || !img.naturalWidth || len <= 0) return;
    const w = PW + 14, nat = w * img.naturalHeight / img.naturalWidth, h = Math.max(nat, len + 12);
    cx.save();
    cx.translate(x + PW / 2, tipY);
    if (down) cx.scale(1, -1);
    if (flip) cx.scale(-1, 1);
    const sp = sprite((img === FRY[0] ? 'a' : 'b') + (flip ? 1 : 0), img, w, nat, flip ? -4 : 4), py = PAD * h / nat;   // la oglindire umbra rămâne tot în dreapta
    cx.drawImage(sp, -w / 2 - PAD, -py, w + 2 * PAD, h + 2 * py);
    cx.restore();
  }
  function drawPipe(p) {
    const len = H - GROUND - p.bot;
    oneFry(FRY[p.v1], p.x, p.top, p.top, true, p.f1);   // de sus, vârful în jos
    oneFry(FRY[p.v2], p.x, p.bot, len, false, p.f2);    // de jos, vârful în sus
  }
  function wing(side, a) {
    // aripă de pasăre: trei pene suprapuse, albe cu contur
    cx.save(); cx.rotate(a);
    const sc = side < 0 ? .95 : 1.05; cx.scale(sc, sc);
    cx.fillStyle = side < 0 ? '#e9dccb' : '#fffdf6'; cx.strokeStyle = '#6b3d14'; cx.lineWidth = 2.2; cx.lineJoin = 'round';
    cx.beginPath();
    cx.moveTo(0, 0);
    cx.bezierCurveTo(-6, -16, -22, -30, -40, -30);
    cx.bezierCurveTo(-36, -24, -36, -22, -42, -18);
    cx.bezierCurveTo(-36, -14, -36, -12, -40, -6);
    cx.bezierCurveTo(-30, -4, -26, 0, -28, 4);
    cx.bezierCurveTo(-18, 6, -8, 6, 0, 0);
    cx.closePath(); cx.fill(); cx.stroke();
    cx.strokeStyle = 'rgba(107,61,20,.45)'; cx.lineWidth = 1.4;
    cx.beginPath(); cx.moveTo(-6, -3); cx.lineTo(-34, -20); cx.moveTo(-6, 0); cx.lineTo(-30, -8); cx.stroke();
    cx.restore();
  }
  function drawBurger() {
    const x = BX(), y = st.y, sz = 58;
    const beat = st.mode === 'over' ? 0 : (st.t * (st.flap > .2 ? .55 : .3));
    const a = Math.sin(beat) * .75 - .15 - st.flap * .5;
    const ok = BURGER.complete && BURGER.naturalWidth;
    // squash & stretch: se lungește la bătaia din aripi, se turtește la impact
    const pose = dy => { cx.save(); cx.translate(x, y + dy); cx.rotate(st.rot); if (!REDUCED) { const f = st.flap, q = st.sq; cx.scale(1 - f * .1 + q * .22, 1 + f * .12 - q * .2); } };
    pose(0);
    cx.save(); cx.translate(-4, -22); wing(-1, a * .9 + .25); cx.restore();          // aripa din spate
    if (ok) { cx.restore(); pose(4 / (DPR * S)); cx.drawImage(sprite('s', BURGER, 86, 63, 0, true), -43 - PAD, -32 - PAD, 86 + 2 * PAD, 63 + 2 * PAD); cx.restore(); pose(0); }   // umbra, mereu în jos
    if (ok) cx.drawImage(BURGER, -43, -32, 86, 63); else cx.drawImage(layers.burger, -32, -28, 64, 56);
    cx.save(); cx.translate(-16, -20); wing(1, a - .15); cx.restore();                       // aripa din față
    cx.restore();
  }
  function outlineText(t, x, y, size, fill) {
    cx.font = `700 ${size}px Oswald, Impact, sans-serif`; cx.textAlign = 'center'; cx.lineJoin = 'round';
    cx.lineWidth = size / 5; cx.strokeStyle = '#27160a'; cx.strokeText(t, x, y);
    cx.fillStyle = fill; cx.fillText(t, x, y);
  }
  function draw() {
    if (!layers.sky) return;
    cx.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
    const sh = st.shake > .5 ? (Math.random() - .5) * st.shake : 0;
    cx.save(); cx.translate(sh, sh * .6);
    cx.drawImage(layers.sky, 0, 0, W, H);
    tile(layers.far, layers.farW, st.scroll * .12, 0, H);
    tile(layers.near, layers.nearW, st.scroll * .28, 0, H);
    tile(layers.wall, layers.wallW, st.scroll * .55, 0, H);
    st.pipes.forEach(drawPipe);
    tile(layers.ground, layers.groundW, st.scroll, H - GROUND, GROUND);
    st.puffs.forEach(p => { cx.globalAlpha = p.life * .8; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(p.x, p.y, 3 + (1 - p.life) * 5, 0, 7); cx.fill(); });
    cx.globalAlpha = 1;
    drawBurger();
    st.crumbs.forEach(c => { cx.save(); cx.globalAlpha = Math.min(1, c.life * 1.5); cx.translate(c.x, c.y); cx.rotate(c.rot); cx.fillStyle = c.c; cx.beginPath(); cx.ellipse(0, 0, c.r * 1.4, c.r, 0, 0, 7); cx.fill(); cx.restore(); });
    st.floats.forEach(f => { cx.globalAlpha = f.life; outlineText('+1', f.x, f.y, 24, '#fff'); }); cx.globalAlpha = 1;
    if (st.mode !== 'ready') { const s = 56 + (st.pop || 0) * 14; outlineText(String(st.score), W / 2, 86, s, '#ffc72c'); }
    else outlineText('FLAPPY BURGER', W / 2, 110, 40, '#ffc72c');
    if (st.mode === 'ready' && best > 0) outlineText('Record: ' + best, W / 2, 146, 20, '#fff');
    cx.restore();
    if (st.flash > .02) { cx.fillStyle = `rgba(255,255,255,${st.flash * .7})`; cx.fillRect(0, 0, W, H); }
  }

  // ---------- buclă cu pas fix (aceeași viteză pe 60/90/120 Hz) ----------
  let last = performance.now(), acc = 0;
  function loop(now) {
    acc += Math.min(100, now - last); last = now;
    if (st.mode === 'pause') acc = 0;
    while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
    draw(); requestAnimationFrame(loop);
  }

  // ---------- control ----------
  stage.addEventListener('pointerdown', e => { if (e.target.closest('.card')) return; e.preventDefault(); flap(); });
  addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (st.mode === 'over') { if (!$('over').hidden) reset(); } else flap(); } });
  $('again').onclick = e => { e.stopPropagation(); reset(); };
  addEventListener('resize', resize);
  resize(); reset(); requestAnimationFrame(loop);
})();
