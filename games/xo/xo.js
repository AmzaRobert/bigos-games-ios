{
const $ = i => document.getElementById(i);
const S = window.BigosSound || { sfx() {}, music() {}, duck() {} };
S.music('xo');
const IMG = { X: '../../assets/mozza.webp', O: '../../assets/burger.webp' };
const FOOD = { X: 'Mozza', O: 'Burger' };
// tot ce pornește mai târziu (linia, bannerul, confetti, mutarea calculatorului) se oprește la joc nou
let timers = [], lineT = 0;
const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; };
function clearFx() {
  timers.forEach(clearTimeout); timers = []; shown = null;
  cells.forEach(c => c.classList.remove('blink'));
  document.querySelectorAll('#board .led, .xcf').forEach(n => n.remove());
  $('board').classList.remove('tie'); $('banner').classList.remove('show');
}
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const KEY = 'bigos-xo';
let shown = null; // linia deja desenată pentru tabla curentă
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let st = { b: Array(9).fill(''), t: 'X', sc: { X: 0, O: 0, D: 0 }, cpu: false, over: false, first: 'X' };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.b) st = Object.assign(st, s); } catch (e) {}

const win = b => LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]) || null;

const cells = [...Array(9)].map((_, i) => {
  const c = document.createElement('button');
  c.className = 'c';
  c.onclick = () => play(i);
  $('board').append(c);
  return c;
});

function render() {
  const w = win(st.b);
  st.b.forEach((v, i) => {
    const c = cells[i];
    if (c.dataset.v !== v) { c.innerHTML = v ? `<img src="${IMG[v]}" alt="${v === 'X' ? 'X' : '0'}">` : ''; c.dataset.v = v; }
    c.setAttribute('aria-label', `Căsuța ${i + 1}, ${v ? FOOD[v] : 'liberă'}`);
    c.disabled = !!v || st.over || (st.cpu && st.t === 'O');
    c.classList.toggle('win', !!w && w.includes(i));
  });
  const key = w ? st.b.join('') : null;
  if (!w) { const old = $('board').querySelector('.led'); if (old) old.remove(); shown = null; }
  else if (shown !== key) { shown = key; celebrate(w, !st.justWon || REDUCED); st.justWon = false; }
  [['sX', st.sc.X], ['sO', st.sc.O], ['sD', st.sc.D]].forEach(([id, v]) => { const el = $(id), t = String(v); if (el.textContent !== t) { const was = el.textContent !== ''; el.textContent = t; if (was && v > 0 && !REDUCED) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } } });
  $('board').dataset.t = st.t;
  $('nO').textContent = st.cpu ? 'Calculator (0)' : 'Burger (0)';
  $('pX').classList.toggle('on', !st.over && st.t === 'X');
  $('pO').classList.toggle('on', !st.over && st.t === 'O');
  $('m2').setAttribute('aria-pressed', !st.cpu); $('m1').setAttribute('aria-pressed', st.cpu);
  $('msg').textContent = w ? (st.b[w[0]] === 'X' ? 'Mozza sticks câștigă!' : (st.cpu ? 'Calculatorul câștigă!' : 'Burgerul câștigă!'))
    : st.over ? 'Egal – toată lumea mănâncă.'
    : st.t === 'X' ? 'Rândul lui Mozza (X)' : (st.cpu ? 'Calculatorul se gândește…' : 'Rândul Burgerului (0)');
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
}

function center(el) {
  const b = $('board').getBoundingClientRect(), r = el.getBoundingClientRect();
  return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2];
}
function celebrate(w, instant) {
  clearTimeout(lineT);
  const old = $('board').querySelector('.led'); if (old) old.remove();
  const cs = w.map(i => cells[i]);
  const draw = () => {
    const [x1, y1] = center(cs[0]), [x2, y2] = center(cs[2]);
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), ext = cells[0].getBoundingClientRect().width * 0.42;
    const ax = x1 - dx / d * ext, ay = y1 - dy / d * ext, bx = x2 + dx / d * ext, by = y2 + dy / d * ext;
    const len = Math.ceil(Math.hypot(bx - ax, by - ay));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'led ' + (instant ? 'on' : 'draw on'));
    svg.style.setProperty('--len', len);
    svg.innerHTML = ['g1', 'g2', 'g3'].map(c => `<line class="${c}" x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}"/>`).join('');
    $('board').append(svg);
  };
  if (instant) { cs.forEach(c => c.classList.remove('blink')); draw(); return; }
  cs.forEach(c => { c.classList.remove('blink'); void c.offsetWidth; c.classList.add('blink'); });
  lineT = later(() => { cs.forEach(c => c.classList.remove('blink')); draw(); }, 760);
}

// confetti BIGOS la victoria unui jucător (nu la calculator); oprit la „reduce motion”
function confetti() {
  if (REDUCED) return;
  const w = document.createElement('div'); w.className = 'xcf'; w.setAttribute('aria-hidden', 'true');
  const C = ['#ffc72c', '#da291c', '#ffffff', '#ff8a00', '#27160a'];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i'); p.style.left = (Math.random() * 100) + '%'; p.style.background = C[i % C.length]; w.append(p);
    const dx = (Math.random() - .5) * 160, rot = (Math.random() - .5) * 900, d = 1600 + Math.random() * 1200;
    p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${dx}px, ${innerHeight + 40}px) rotate(${rot}deg)`, opacity: .9 }], { duration: d, delay: Math.random() * 400, easing: 'cubic-bezier(.25,.6,.45,1)', fill: 'forwards' });
  }
  document.body.append(w); setTimeout(() => w.remove(), 3400);
}
function stat(k) {
  // puncte BIGOS doar când îl bați pe calculator (games + X dau puncte pe server: 10 + 5);
  // egalurile, înfrângerile și jocurile în doi se numără separat (xn, pX, pO), fără puncte
  let s = { games: 0, X: 0, O: 0, cpu: 0, D: 0, xn: 0, pX: 0, pO: 0 };
  try { Object.assign(s, JSON.parse(localStorage.getItem('bigos-stats')) || {}); } catch (e) {}
  const pts = st.cpu && k === 'X';
  if (pts) { s.games++; s.X++; }
  else { s.xn = (+s.xn || 0) + 1; if (k === 'D' || k === 'cpu') s[k]++; else s['p' + k] = (+s['p' + k] || 0) + 1; }
  try { localStorage.setItem('bigos-stats', JSON.stringify(s)); } catch (e) {}
  const w = k === 'D' ? null : k;
  later(() => S.sfx(k === 'D' ? 'draw' : k === 'cpu' ? 'lose' : 'win'), 350);
  if (k === 'X' || k === 'O') later(confetti, 900);
  if (k === 'D' && !REDUCED) { const b = $('board'); b.classList.remove('tie'); void b.offsetWidth; b.classList.add('tie'); }
  $('bImg').src = w === 'X' ? IMG.X : w ? IMG.O : '../../assets/logo.png';
  $('bT').textContent = w === 'X' ? 'Mozza câștigă!' : w === 'cpu' ? 'Calculatorul câștigă!' : w === 'O' ? 'Burgerul câștigă!' : 'Egal!';
  $('bS').textContent = pts ? '+15 puncte BIGOS' : st.cpu ? 'Bate calculatorul și primești 15 puncte BIGOS' : 'Jocul în doi e doar de distracție, fără puncte';
  later(() => $('banner').classList.add('show'), 1700);
}

function play(i) {
  if (st.b[i] || st.over) return;
  st.b[i] = st.t;
  S.sfx(st.t === 'X' ? 'x' : 'o');
  if (win(st.b)) { st.over = true; st.justWon = true; st.sc[st.t]++; stat(st.cpu && st.t === 'O' ? 'cpu' : st.t); if (navigator.vibrate) try { navigator.vibrate([40, 40, 80]); } catch (e) {} }
  else if (st.b.every(Boolean)) { st.over = true; st.sc.D++; stat('D'); }
  else st.t = st.t === 'X' ? 'O' : 'X';
  render();
  if (st.cpu && st.t === 'O' && !st.over) later(cpu, 500);
}

function mm(b, p) {
  const w = win(b);
  if (w) return b[w[0]] === 'O' ? 10 : -10;
  if (b.every(Boolean)) return 0;
  let best = p === 'O' ? -99 : 99;
  for (let i = 0; i < 9; i++) if (!b[i]) {
    b[i] = p; const s = mm(b, p === 'O' ? 'X' : 'O'); b[i] = '';
    best = p === 'O' ? Math.max(best, s) : Math.min(best, s);
  }
  return best;
}

function cpu() {
  if (st.over || st.t !== 'O') return;
  const free = st.b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
  let pick;
  if (Math.random() < 0.2) pick = free[Math.floor(Math.random() * free.length)];
  else { let bs = -99; for (const i of free) { st.b[i] = 'O'; const s = mm(st.b, 'X'); st.b[i] = ''; if (s > bs) { bs = s; pick = i; } } }
  play(pick);
}

function newGame() {
  S.sfx('start');
  clearFx();
  st.first = st.first === 'X' ? 'O' : 'X';
  st.b = Array(9).fill(''); st.t = st.first; st.over = false;
  render();
  if (st.cpu && st.t === 'O') later(cpu, 500);
}
const setMode = c => { if (st.cpu !== c) { st.cpu = c; st.sc = { X: 0, O: 0, D: 0 }; st.first = 'O'; newGame(); } };

$('again').onclick = newGame;
$('bAgain').onclick = newGame;
$('reset').onclick = () => { st.sc = { X: 0, O: 0, D: 0 }; st.first = 'O'; newGame(); };
$('m2').onclick = () => setMode(false);
$('m1').onclick = () => setMode(true);

if (location.hash === '#cpu' && !st.cpu) { st.cpu = true; st.sc = { X: 0, O: 0, D: 0 }; st.b = Array(9).fill(''); st.t = 'X'; st.over = false; }
render();
if (st.cpu && st.t === 'O' && !st.over) later(cpu, 500);
addEventListener('resize', () => { const w = win(st.b); if (w) celebrate(w, true); });
}
