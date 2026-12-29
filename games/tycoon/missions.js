// Misiunile zilei din BIGOS Tycoon: 3 misiuni pe zi (ziua din calendar, ora României), cu bonus de bani DOAR în joc.
// Nu dau puncte BIGOS și nu ating contul. Starea stă în salvarea jocului (S.mis).
// „20 de clienți”, „101 clienți”, „1 client”: cu „de” când ultimele două cifre sunt 00 sau 20–99
export const deN = n => { const k = Math.abs(n) % 100; return Math.abs(n) >= 20 && (k === 0 || k >= 20) ? `${n} de` : String(n); };
export const ro = (n, one, many) => n === 1 ? `1 ${one}` : `${deN(n)} ${many}`;
const POOL = [
  { id: 'serve', ic: 'serve', t: g => `Servește ${ro(g, 'client', 'clienți')}`, g: [20, 35, 55], r: 45 },
  { id: 'tips', ic: 'tip', t: g => ro(g, 'client mulțumit (cu bacșiș)', 'clienți mulțumiți (cu bacșiș)'), g: [8, 14, 22], r: 50 },
  { id: 'combo', ic: 'combo', t: g => `Vinde ${ro(g, 'meniu', 'meniuri')} (burger + cartofi)`, g: [6, 10, 15], r: 50 },
  { id: 'cash', ic: 'cash', t: g => `Strânge ${ro(g, 'ban', 'bani')} de pe mese`, g: [250, 500, 900], r: 45, money: 1 },
  { id: 'clean', ic: 'clean', t: () => 'O zi întreagă fără client plecat nervos', g: [1, 1, 1], r: 70 },
  { id: 'profit', ic: 'profit', t: g => g > 1 ? `Încheie ${ro(g, 'zi', 'zile')} pe profit` : 'Încheie o zi pe profit', g: [1, 2, 2], r: 60 },
  { id: 'rush', ic: 'rush', t: g => `Servește ${ro(g, 'client nervos', 'clienți nervoși')}`, g: [3, 5, 8], r: 60, lvl: 2 },
  { id: 'mozza', ic: 'mozza', t: g => `Vinde ${ro(g, 'porție', 'porții')} de Mozza Sticks`, g: [6, 10, 15], r: 55, lvl: 2 },
  { id: 'big', ic: 'big', t: g => `Servește ${ro(g, 'comandă', 'comenzi')} de 3 produse`, g: [3, 5, 8], r: 60, lvl: 3 }
];
export const MIS_BONUS = 1.5; // bonusul pentru toate 3 = 1,5 × media recompenselor

// data de azi în România, ex. „2026-12-24”
export function today(now = Date.now()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
  catch (e) { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
}
// cât mai e până la miezul nopții în România
export function leftToday(now = Date.now()) {
  let h = 0, m = 0;
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    h = +p.find(x => x.type === 'hour').value; m = +p.find(x => x.type === 'minute').value;
  } catch (e) { const d = new Date(now); h = d.getHours(); m = d.getMinutes(); }
  const left = 24 * 60 - (h * 60 + m);
  return left >= 60 ? `${Math.floor(left / 60)} h ${left % 60} min` : `${Math.max(1, left)} min`;
}
// generator determinist după dată: aceleași misiuni toată ziua, chiar dacă redeschizi jocul
function rng(seed) { let h = 2166136261; for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; }; }
export function makeMissions(date, lvl, mult) {
  const r = rng(date), tier = lvl >= 6 ? 2 : lvl >= 3 ? 1 : 0;
  const pool = POOL.filter(p => p.id !== 'serve' && (p.lvl || 1) <= lvl);
  const picks = [POOL[0]];
  while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const scale = (1 + .15 * (lvl - 1)) * mult;
  const L = picks.map(p => {
    const g = Math.round(p.g[tier] * (p.money ? mult : 1));
    return { id: p.id, g, p: 0, r: Math.round(p.r * scale / 5) * 5, c: 0 };
  });
  return { d: date, L, b: 0, bonus: Math.round(L.reduce((s, m) => s + m.r, 0) / 3 * MIS_BONUS / 5) * 5, seen: 0 };
}
export const misTitle = m => { const p = POOL.find(x => x.id === m.id); return p ? p.t(m.g) : m.id; };
export const misIcon = m => (POOL.find(x => x.id === m.id) || {}).ic || 'serve';
// iconițe SVG proprii (linii simple, culorile BIGOS)
export const ICONS = {
  serve: '<path d="M4 15h16M6 15a6 6 0 0 1 12 0M12 7V5.5M3 18h18"/>',
  tip: '<circle cx="12" cy="12" r="8"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.5-1.2-1.4 0-2.5.8-2.5 1.9 0 2.6 5 1.4 5 4.2 0 1.1-1.1 1.9-2.5 1.9-1 0-2-.4-2.6-1.2M12 6.5V8M12 16v1.5"/>',
  combo: '<path d="M4 11a8 6 0 0 1 16 0zM3.5 14h17M5 17h14a1 1 0 0 1-1 2H6a1 1 0 0 1-1-2z"/>',
  cash: '<rect x="3" y="7" width="18" height="11" rx="2"/><circle cx="12" cy="12.5" r="2.6"/><path d="M6 10v5M18 10v5"/>',
  clean: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8M9 9.8h.01M15 9.8h.01"/>',
  profit: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
  rush: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M10 3h4M12 3v2.5"/>',
  mozza: '<path d="M7 20l3-14M12 20l1-14M17 20l-1-14"/><path d="M5 20h14"/>',
  big: '<path d="M4 9h16l-1.5 10h-13zM8 9V7a4 4 0 0 1 8 0v2"/>'
};

// ---------- seria de zile: Bonusul zilei luat în zile la rând → Cufărul săptămânii la 7 (tot bani DOAR în joc) ----------
export const SER_LEN = 7, SER_MULT = 3; // cufărul = 3 × Bonusul zilei din ziua a 7-a
// ziua dinainte, pentru o dată „AAAA-LL-ZZ”
export function yesterday(d) {
  const [y, m, z] = String(d).split('-').map(Number);
  const t = new Date(Date.UTC(y, (m || 1) - 1, (z || 1) - 1));
  return t.toISOString().slice(0, 10);
}
// ziua de grație: dacă sari O SINGURĂ zi, seria nu se pierde – cel mult o dată la 7 zile
export const GRACE_DAYS = 7;
export function daysBetween(a, b) {
  const p = s => { const [y, m, z] = String(s).split('-').map(Number); return Date.UTC(y, (m || 1) - 1, z || 1); };
  return Math.round((p(b) - p(a)) / 864e5);
}
// ziua de grație se poate folosi azi? (nefolosită niciodată sau folosită acum cel puțin 7 zile)
export function graceOk(ser, d) { return !ser || !ser.gu || daysBetween(ser.gu, d) >= GRACE_DAYS; }
// peste câte zile revine ziua de grație (0 = e disponibilă)
export function graceIn(ser, d) { return graceOk(ser, d) ? 0 : GRACE_DAYS - daysBetween(ser.gu, d); }
// seria s-a oprit alaltăieri, dar ziua de grație o poate salva dacă iei bonusul azi
export function serAtRisk(ser, d) {
  return !!(ser && ser.last && (ser.n || 0) > 0 && (ser.n || 0) < SER_LEN && ser.last === yesterday(yesterday(d)) && graceOk(ser, d));
}
// câte zile are seria azi (0 dacă s-a rupt: nu ai luat bonusul nici azi, nici ieri și nici ziua de grație nu o mai salvează)
export function serNow(ser, d) {
  if (!ser || !ser.last) return 0;
  return ser.last === d || ser.last === yesterday(d) || serAtRisk(ser, d) ? Math.min(SER_LEN, ser.n || 0) : 0;
}
// se cheamă când iei Bonusul zilei (o dată pe zi); întoarce seria nouă
export function serStep(ser, d, bonus) {
  ser = ser && typeof ser === 'object' ? ser : { n: 0, last: '', ch: 0, v: 0 };
  if (ser.last === d) return ser;
  let prev = ser.last === yesterday(d) ? (ser.n || 0) : 0;
  if (!prev && serAtRisk(ser, d)) { prev = ser.n || 0; ser.gu = yesterday(d); ser.gs = d; } // ziua de grație salvează seria
  ser.n = prev >= SER_LEN ? 1 : prev + 1; // după 7 zile începe o săptămână nouă
  ser.last = d;
  if (ser.n === SER_LEN && !ser.ch) { ser.ch = 1; ser.v = Math.round(bonus * SER_MULT / 5) * 5; }
  return ser;
}
// „Seria în pericol”: ai o serie de 3+ zile (încă nu săptămâna completă) și n-ai luat azi Bonusul zilei
export const SER_WARN = 3;
export function serDanger(ser, d) {
  const n = serNow(ser, d);
  return !!(ser && ser.last !== d && n >= SER_WARN && n < SER_LEN) ? n : 0;
}
