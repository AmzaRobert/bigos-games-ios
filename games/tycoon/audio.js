// Sunetul din BIGOS Tycoon: muzică de fundal în buclă + efecte (fișiere generate de scripts/tycoon_audio.py).
// Respectă butonul de sunet al aplicației (BigosSound.mode: all / sfx / off).
const NAMES = ['click', 'pop', 'coin', 'register', 'order', 'serve', 'buy', 'levelup', 'disaster', 'penalty', 'whoosh', 'crowd'];
const VOL = { click: .5, pop: .55, coin: .6, register: .55, order: .5, serve: .55, buy: .6, levelup: .7, disaster: .75, penalty: .6, whoosh: .5, crowd: .95 };
let ctx = null, master, musicG, sfxG, buf = {}, musicSrc = null, wantMusic = false, ducked = false, loading = null, lastPlay = {};
const mode = () => (window.BigosSound && window.BigosSound.mode) || 'all';
function init() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.connect(master);
  musicG = ctx.createGain(); musicG.gain.value = 0; musicG.connect(comp);
  sfxG = ctx.createGain(); sfxG.connect(comp);
  loading = Promise.all(['music', ...NAMES].map(n => fetch(`audio/${n}.mp3`).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then(b => { buf[n] = b; }).catch(() => {})));
  loading.then(() => { if (wantMusic) startMusic(); });
  return ctx;
}
function startMusic() {
  if (!ctx || !buf.music || musicSrc || mode() !== 'all') return;
  musicSrc = ctx.createBufferSource(); musicSrc.buffer = buf.music; musicSrc.loop = true; musicSrc.connect(musicG); musicSrc.start();
  musicG.gain.cancelScheduledValues(ctx.currentTime); musicG.gain.setTargetAtTime(ducked ? .08 : .32, ctx.currentTime, .6);
}
function stopMusic() { if (!musicSrc) return; const s = musicSrc; musicSrc = null; musicG.gain.setTargetAtTime(0, ctx.currentTime, .25); setTimeout(() => { try { s.stop(); } catch (e) {} }, 900); }
export const Audio = {
  unlock() { if (!init()) return; if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (wantMusic) startMusic(); },
  music(on) { wantMusic = on; if (!ctx) return; if (on && ctx.state !== 'running') ctx.resume().catch(() => {}); on ? startMusic() : stopMusic(); },
  play(name, vol = 1, rate = 1) {
    if (mode() === 'off' || !ctx || !buf[name]) return null;
    const now = performance.now(); if (lastPlay[name] && now - lastPlay[name] < 45) return null; lastPlay[name] = now;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate * (1 + (Math.random() - .5) * .04);
    g.gain.value = VOL[name] * vol; s.connect(g); g.connect(sfxG); s.start(); return { stop() { try { g.gain.setTargetAtTime(0, ctx.currentTime, .15); setTimeout(() => s.stop(), 600); } catch (e) {} } };
  },
  duck(on) { ducked = on; if (ctx) musicG.gain.setTargetAtTime(on ? .08 : (musicSrc ? .32 : 0), ctx.currentTime, .3); },
  tick() { if (!ctx) return; const m = mode(); sfxG.gain.value = m === 'off' ? 0 : 1; if (m !== 'all' && musicSrc) stopMusic(); else if (m === 'all' && wantMusic && !musicSrc && ctx.state === 'running') startMusic(); }
};
