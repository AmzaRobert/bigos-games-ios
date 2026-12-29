// BIGOS sunet: muzică și efecte generate în browser (Web Audio), fără fișiere audio.
// Folosire: BigosSound.music('flappy' | 'xo'), BigosSound.sfx('flap'), BigosSound.duck(true/false).
// Butonul de sunet se pune singur în bara de sus a jocului (3 stări: tot / doar efecte / fără sunet).
(() => {
  const KEY = 'bigos-sound';            // 'all' | 'sfx' | 'off'
  let mode = 'all';
  try { mode = localStorage.getItem(KEY) || 'all'; } catch (e) {}
  if (!['all', 'sfx', 'off'].includes(mode)) mode = 'all';

  let ctx = null, master, musicBus, sfxBus, noiseBuf = null;
  let track = null, timer = null, nextT = 0, stepI = 0, ducked = false;

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 1;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 6; comp.attack.value = .003; comp.release.value = .2;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyMode(true);
    return ctx;
  }
  // Pe iPhone/Android sunetul pornește doar după prima atingere.
  // iPhone: un <audio> mut care rulează face ca sunetul să se audă și cu butonul de silențios pornit.
  let keep = null;
  function keepAlive() {
    if (keep || mode === 'off') return;
    try {
      const n = 8000, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
      for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
      keep = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
      keep.loop = true; keep.setAttribute('playsinline', ''); keep.volume = .01;
      const pr = keep.play(); if (pr) pr.catch(() => { keep = null; });
    } catch (e) { keep = null; }
  }
  function unlock() {
    if (!init()) return;
    keepAlive();
    if (ctx.state !== 'running') ctx.resume().then(() => { if (track && !timer && mode === 'all') startLoop(); }).catch(() => {});
    if (track && !timer && mode === 'all') startLoop();
  }
  ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend', 'click'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));

  const hz = n => 440 * Math.pow(2, (n - 69) / 12);     // notă MIDI → frecvență

  function tone(bus, t, f, dur, { type = 'square', vol = .3, a = .005, f2 = null, rel = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(.0008, t + (rel || dur));
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + (rel || dur) + .02);
  }
  function noise(bus, t, dur, { vol = .3, hp = 1000, lp = 12000 } = {}) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), h = ctx.createBiquadFilter(), l = ctx.createBiquadFilter();
    s.buffer = noiseBuf; h.type = 'highpass'; h.frequency.value = hp; l.type = 'lowpass'; l.frequency.value = lp;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(h); h.connect(l); l.connect(g); g.connect(bus);
    s.start(t); s.stop(t + dur + .02);
  }

  // ---------- Efecte ----------
  const FX = {
    flap(t) { tone(sfxBus, t, 380, .09, { type: 'square', vol: .16, f2: 760 }); noise(sfxBus, t, .08, { vol: .1, hp: 2500 }); },
    point(t) { tone(sfxBus, t, hz(83), .07, { vol: .18 }); tone(sfxBus, t + .07, hz(88), .16, { vol: .18 }); },
    hit(t) { noise(sfxBus, t, .25, { vol: .45, hp: 200, lp: 3000 }); tone(sfxBus, t, 160, .25, { type: 'triangle', vol: .5, f2: 50 }); },
    fall(t) { tone(sfxBus, t + .12, 600, .55, { type: 'triangle', vol: .25, f2: 90 }); },
    record(t) { [72, 76, 79, 84, 88].forEach((n, i) => tone(sfxBus, t + i * .08, hz(n), .18, { vol: .16 })); },
    over(t) { [67, 64, 60, 55].forEach((n, i) => tone(sfxBus, t + i * .14, hz(n), .2, { type: 'triangle', vol: .3 })); },
    start(t) { tone(sfxBus, t, hz(72), .08, { vol: .14 }); tone(sfxBus, t + .08, hz(79), .14, { vol: .14 }); },
    x(t) { tone(sfxBus, t, hz(76), .12, { type: 'square', vol: .14, f2: hz(71) }); noise(sfxBus, t, .05, { vol: .08, hp: 4000 }); },
    o(t) { tone(sfxBus, t, hz(67), .14, { type: 'triangle', vol: .35, f2: hz(74) }); },
    win(t) { [60, 64, 67, 72].forEach((n, i) => tone(sfxBus, t + i * .1, hz(n), .22, { vol: .16 })); [72, 76, 79].forEach(n => tone(sfxBus, t + .45, hz(n), .6, { type: 'triangle', vol: .2 })); },
    lose(t) { [70, 67, 63].forEach((n, i) => tone(sfxBus, t + i * .18, hz(n), .25, { type: 'triangle', vol: .3 })); tone(sfxBus, t + .54, hz(58), .6, { type: 'triangle', vol: .3, f2: hz(55) }); },
    draw(t) { tone(sfxBus, t, hz(67), .2, { type: 'triangle', vol: .3 }); tone(sfxBus, t + .2, hz(67), .3, { type: 'triangle', vol: .3 }); },
    click(t) { tone(sfxBus, t, 1200, .04, { type: 'square', vol: .08, f2: 900 }); },
    reel(t) { tone(sfxBus, t, 1600, .025, { type: 'square', vol: .05 }); },
    stop(t) { tone(sfxBus, t, 220, .12, { type: 'triangle', vol: .45, f2: 120 }); noise(sfxBus, t, .06, { vol: .2, hp: 800, lp: 4000 }); },
    lever(t) { tone(sfxBus, t, 300, .18, { type: 'sawtooth', vol: .12, f2: 120 }); noise(sfxBus, t + .05, .15, { vol: .15, hp: 1500 }); },
    coin(t) { [88, 93].forEach((n, i) => tone(sfxBus, t + i * .08, hz(n), .2, { type: 'square', vol: .14 })); },
    bigwin(t) { [76, 79, 84, 88, 91, 96].forEach((n, i) => tone(sfxBus, t + i * .07, hz(n), .18, { type: 'square', vol: .13 })); for (let i = 0; i < 6; i++) tone(sfxBus, t + .45 + i * .06, hz(96), .05, { vol: .1 }); },
    jackpot(t) { [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(sfxBus, t + i * .09, hz(n), .25, { vol: .16 })); [72, 76, 79, 84].forEach(n => tone(sfxBus, t + .7, hz(n), 1.4, { type: 'triangle', vol: .22 })); for (let i = 0; i < 14; i++) tone(sfxBus, t + .7 + i * .07, hz(96 + (i % 3) * 2), .06, { vol: .08 }); },
    nope(t) { tone(sfxBus, t, hz(64), .15, { type: 'triangle', vol: .3 }); tone(sfxBus, t + .15, hz(60), .3, { type: 'triangle', vol: .3 }); }
  };
  // clopoțel de cazino, foarte tare: parțiale inarmonice cu stingere lungă
  function bell(t, f, vol) {
    [[1, 1], [2.76, .6], [5.4, .4], [8.93, .25], [13.34, .12]].forEach(([r, v]) => tone(sfxBus, t, f * r, 2.2 / Math.sqrt(r), { type: 'sine', vol: vol * v, a: .002 }));
    noise(sfxBus, t, .03, { vol: vol * .5, hp: 3000 });
  }
  // fișiere audio (vocea de la jackpot)
  const clips = {};
  function loadClip(url) {
    if (clips[url] || !init()) return;
    clips[url] = fetch(url).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).catch(e => { console.warn('clip', url, e); return null; });
  }
  async function clip(url, vol = 1.6, when = 0) {
    if (mode === 'off' || !init()) return;
    loadClip(url); const buf = await clips[url]; if (!buf) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = vol;
    s.connect(g); g.connect(sfxBus); s.start(ctx.currentTime + when);
  }
  // Jackpot: clopoțelul sună întâi singur, apoi vocea se aude CLAR (fără nimic peste ea), apoi fanfara.
  async function jackpot(voiceUrl) {
    if (mode === 'off' || !init()) return;
    if (ctx.state !== 'running') { try { await ctx.resume(); } catch (e) {} }
    duck(true); setTimeout(() => duck(false), 6000);
    const t = ctx.currentTime + .02;
    for (let i = 0; i < 4; i++) bell(t + i * .12, i % 2 ? 1568 : 1319, .5);   // ding-ding-ding tare
    let vDur = 0;
    if (voiceUrl) {
      loadClip(voiceUrl); const buf = await clips[voiceUrl];
      if (buf) {
        const at = Math.max(t + .35, ctx.currentTime + .02);
        const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = 2.4;
        s.connect(g); g.connect(master); s.start(at); vDur = (at - t) + buf.duration;
      }
    }
    const after = t + Math.max(.5, vDur) + .1;
    bell(after, 1047, .6); FX.jackpot(after);
  }
  function sfx(name) {
    if (mode === 'off' || !FX[name]) return;
    if (!init()) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    FX[name](ctx.currentTime + .005);
  }

  // ---------- Muzică ----------
  // Fiecare pas e o optime. m = melodie, b = bas (note MIDI, 0 = pauză), d = tobe (k = toba mare, s = cutie, h = cinel).
  const TRACKS = {
    flappy: {                         // energic, stil arcade
      bpm: 150, vol: .22,
      m: [76,0,79,0,81,79,76,0, 74,0,76,0,79,0,0,0, 76,0,79,0,84,83,81,0, 79,0,76,0,74,0,0,0,
          72,0,74,0,76,74,72,0, 69,0,72,0,74,0,0,0, 76,0,79,81,79,76,74,72, 74,0,76,0,72,0,0,0],
      b: [48,0,48,55,48,0,48,55, 43,0,43,50,43,0,43,50, 45,0,45,52,45,0,45,52, 43,0,43,50,47,0,47,50,
          41,0,41,48,41,0,41,48, 45,0,45,52,45,0,45,52, 41,0,41,48,43,0,43,50, 48,0,48,55,48,0,0,0],
      d: 'k.h.s.h.k.k.s.hh'
    },
    slot: {                           // lounge de cazinou Vegas: swing, bas „walking”, acorduri jazz, vibrafon
      bpm: 112, vol: .16, swing: .18, mType: 'vibe',
      m: [76,0,79,0,0,77,76,0, 72,0,0,0,74,0,76,0, 77,0,81,0,0,79,77,0, 74,0,0,0,79,0,0,0,
          79,0,84,0,83,0,79,0, 81,0,79,0,76,0,72,0, 74,0,77,0,81,0,79,77, 76,0,74,0,71,0,0,0],
      b: [48,0,52,0,55,0,57,0, 45,0,48,0,52,0,55,0, 50,0,53,0,57,0,53,0, 43,0,47,0,50,0,53,0,
          48,0,52,0,55,0,57,0, 45,0,48,0,52,0,55,0, 50,0,53,0,57,0,53,0, 43,0,47,0,50,0,47,0],
      c: [[60,64,67,71],[57,60,64,67],[62,65,69,72],[55,59,62,65]],   // un acord pe măsură: Cmaj7, Am7, Dm7, G7
      cSteps: [2, 5],
      d: 'khshkhshkhshkhsk'
    },
    xo: {                             // relaxat, cu groove
      bpm: 104, vol: .2,
      m: [72,0,0,76,0,79,0,0, 77,0,76,0,74,0,0,0, 71,0,0,74,0,77,0,0, 76,0,74,0,72,0,0,0,
          69,0,72,0,76,0,74,72, 74,0,0,0,71,0,0,0, 72,0,76,0,79,0,81,79, 76,0,0,0,0,0,0,0],
      b: [48,0,55,0,52,0,55,0, 41,0,48,0,45,0,48,0, 43,0,50,0,47,0,50,0, 48,0,55,0,52,0,43,0,
          45,0,52,0,48,0,52,0, 43,0,50,0,47,0,50,0, 41,0,48,0,45,0,43,0, 48,0,43,0,48,0,0,0],
      d: 'k.h.s.h.k.hks.h.'
    }
  };
  function schedule() {
    const tr = TRACKS[track]; if (!tr) return;
    const st = 60 / tr.bpm / 2;
    while (nextT < ctx.currentTime + .25) {
      const sw = tr.swing && stepI % 2 ? st * tr.swing : 0;          // swing: optimile de pe contratimp întârzie puțin
      const t = nextT + sw, i = stepI % tr.m.length, dI = stepI % tr.d.length;
      const v = tr.vol;
      if (tr.m[i]) {
        if (tr.mType === 'vibe') {                                    // vibrafon: sinus + armonică, sunet rotund
          tone(musicBus, t, hz(tr.m[i]), st * 2.2, { type: 'sine', vol: v * .9, a: .004 });
          tone(musicBus, t, hz(tr.m[i]) * 4, st * .6, { type: 'sine', vol: v * .12, a: .002 });
        } else tone(musicBus, t, hz(tr.m[i]), st * .9, { type: 'square', vol: v * .55, a: .008 });
      }
      if (tr.b[i]) tone(musicBus, t, hz(tr.b[i]), st * 1.6, { type: 'triangle', vol: v * 1.6, a: .01 });
      if (tr.c) {
        const bar = Math.floor(i / 8), pos = i % 8;
        if (tr.cSteps.includes(pos)) tr.c[bar % tr.c.length].forEach(n => tone(musicBus, t, hz(n), st * .8, { type: 'triangle', vol: v * .28, a: .006 }));
      }
      const dc = tr.d[dI];
      if (dc === 'k') tone(musicBus, t, 140, .14, { type: 'sine', vol: v * 2.6, f2: 45 });
      if (dc === 's') noise(musicBus, t, tr.swing ? .18 : .12, { vol: v * (tr.swing ? .7 : 1.1), hp: tr.swing ? 2500 : 1500, lp: 8000 });   // la swing: „perie” pe toba mică
      if (dc === 'h' || dc === 'k' || dc === 's') noise(musicBus, t, tr.swing ? .06 : .03, { vol: v * .45, hp: 7000 });
      nextT += st; stepI++;
    }
  }
  function startLoop() {
    if (timer || !ctx) return;
    nextT = ctx.currentTime + .08; stepI = 0;
    fadeMusic(ducked ? .35 : 1, .4);
    timer = setInterval(schedule, 60); schedule();
  }
  function stopLoop() { if (timer) { clearInterval(timer); timer = null; } }
  function fadeMusic(level, time) {
    if (!ctx) return;
    const g = musicBus.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(level, now + time);
  }
  function music(name) { track = name; if (ctx && ctx.state === 'running' && mode === 'all') startLoop(); }
  function duck(on) { ducked = !!on; if (timer) fadeMusic(on ? .35 : 1, .3); }

  function applyMode(silent) {
    if (!ctx) return;
    sfxBus.gain.value = mode === 'off' ? 0 : 1;
    if (mode === 'all') { if (track && ctx.state === 'running') startLoop(); }
    else { fadeMusic(0, .15); setTimeout(() => { if (mode !== 'all') stopLoop(); }, 200); }
    if (!silent) paint();
  }

  // Pauză când aplicația iese din ecran.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { stopLoop(); ctx.suspend().catch(() => {}); }
    else ctx.resume().then(() => { if (track && mode === 'all') startLoop(); }).catch(() => {});
  });

  // ---------- Butonul de sunet ----------
  const ICONS = {
    all: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 010 7M18.8 6a8.5 8.5 0 010 12"/>',
    sfx: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 9.5a3.5 3.5 0 010 5"/>',
    off: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'
  };
  const LABEL = { all: 'Muzică și efecte', sfx: 'Doar efecte', off: 'Fără sunet' };
  let btn = null, tip = null, tipT = 0;
  function paint() {
    if (!btn) return;
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[mode]}</svg>`;
    btn.setAttribute('aria-label', 'Sunet: ' + LABEL[mode]);
    btn.classList.toggle('muted', mode === 'off');
  }
  function showTip() {
    if (!tip) { tip = document.createElement('div'); tip.className = 'sndtip'; document.body.append(tip); }
    tip.textContent = LABEL[mode]; tip.classList.add('show');
    clearTimeout(tipT); tipT = setTimeout(() => tip.classList.remove('show'), 1300);
  }
  function cycle() {
    mode = mode === 'all' ? 'sfx' : mode === 'sfx' ? 'off' : 'all';
    try { localStorage.setItem(KEY, mode); } catch (e) {}
    unlock(); applyMode(); paint(); showTip();
    if (mode !== 'off') sfx('click');
  }
  function mount() {
    const bar = document.querySelector('.bar'); if (!bar || btn) return;
    const css = document.createElement('style');
    css.textContent = '.snd{width:44px;height:44px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:var(--sh);flex:none;border:0;color:var(--ink);cursor:pointer}' +
      '.snd svg{width:23px;height:23px}.snd.muted{color:var(--red)}' +
      '.sndtip{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 78px);transform:translate(-50%,-8px);background:#27160a;color:#fff;font:800 14px Nunito,sans-serif;padding:8px 14px;border-radius:999px;opacity:0;pointer-events:none;transition:.2s;z-index:60}' +
      '.sndtip.show{opacity:1;transform:translate(-50%,0)}';
    document.head.append(css);
    btn = document.createElement('button'); btn.className = 'snd'; btn.type = 'button';
    btn.addEventListener('pointerdown', e => e.stopPropagation());
    btn.addEventListener('click', e => { e.stopPropagation(); cycle(); });
    const lg = bar.querySelector('.lg'); bar.insertBefore(btn, lg || null);
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();

  window.BigosSound = { sfx, music, duck, unlock, clip, loadClip, jackpot, get mode() { return mode; } };
})();
