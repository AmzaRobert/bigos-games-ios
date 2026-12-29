// BIGOS Tycoon 3D – lanț de restaurante BIGOS în orașele din România.
// Clienții comandă, bucătarii gătesc, ospătarii servesc; cu banii extinzi restaurantul și deschizi altele noi.
// three.js (MIT) + modele proprii (models.js), sunete proprii (audio.js). Progres salvat local (localStorage).
import * as THREE from './vendor/three.module.min.js';
import { ro, today, leftToday, makeMissions, misTitle, misIcon, ICONS, SER_LEN, serNow, serStep, serAtRisk, graceIn, serDanger } from './missions.js';
import { RoomEnvironment } from './vendor/addons/environments/RoomEnvironment.js';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { GTAOPass } from './vendor/addons/postprocessing/GTAOPass.js';
import { BokehPass } from './vendor/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from './vendor/addons/postprocessing/ShaderPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';
import { VignetteShader } from './vendor/addons/shaders/VignetteShader.js';
import * as Mod from './models.js';
import { join } from './merge.js';
import { CITIES, city, cityCost, countyTxt } from './cities.js';
import { Audio } from './audio.js';
import { createMap } from './map.js';
import { loadChef, chefLook, createChefEditor } from './chef.js';
const { M, mesh, rbox, boxG, cylG, canvasTex, TEX, share, disposeTree } = Mod;

const $ = id => document.getElementById(id);
const cv = $('cv'), stage = $('stage'), OV = $('ov');
const KEY = 'bigos-tycoon';
const W = 10, D = 12;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const fmt = n => { n = Math.floor(n); return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.0', '').replace('.', ',') + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace('.0', '').replace('.', ',') + 'k' : String(n); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- produse, locuri ----------
const PROD = { burger: { n: 'Burger', p: 15 }, cartofi: { n: 'Cartofi', p: 6 }, mozza: { n: 'Mozza Sticks', p: 9 } };
const GRILLS = [{ x: .4, y: .35 }, { x: 2.3, y: .35 }, { x: 4.2, y: .35 }, { x: .4, y: 2.6 }];
const FRYERS = [{ x: 6.1, y: .35 }, { x: 8.0, y: .35 }, { x: 8.0, y: 2.6 }];
// mesele sunt așezate pe lungime (scaune pe laturi), în 2 coloane și 3 rânduri, cu culoare de trecere între rânduri
const TABLES = [{ x: 5.95, y: 6.35 }, { x: 8.9, y: 6.35 }, { x: 5.95, y: 8.4 }, { x: 8.9, y: 8.4 }, { x: 5.95, y: 10.45 }, { x: 8.9, y: 10.45 }];
const GAPS = [5.5, 7.37, 9.42, 11.45];
const gapNear = y => GAPS.reduce((b, g) => Math.abs(g - y) < Math.abs(b - y) ? g : b);
const QX = 2.1, QY = 6.55, QSTEP = .72, QMAX = 6;
const DOOR = { x: 3.3, y: 12.9 };
const LANE_K = 4.95, AISLE = 4.6;
const STACK_MAX = 8;

// ---------- salvare (mai multe restaurante, un singur portofel) ----------
const OWN0 = { grill: 1, fryer: 1, cook: 2, table: 1, table4: 0, cashier: 0, cashSpd: 0, waiter: 0, cookSpd: 0, waitSpd: 0, ads: 0 };
const newRest = () => ({ lvl: 1, xp: 0, served: 0, lost: 0, own: { ...OWN0 } });
// due = cheltuielile fixe adunate până acum azi (se plătesc la sfârșitul zilei), at = secunde petrecute azi în fiecare oraș
const newDay = n => ({ n: n || 1, t: 0, inc: 0, ingr: 0, pen: 0, pas: 0, lost: 0, ev: null, due: { rent: 0, wages: 0, util: 0, ads: 0 }, at: {} });
const fresh = () => ({ v: 2, money: 150, day: newDay(1), cur: 'craiova', tut: false, rest: { craiova: newRest() }, seen: Date.now(), started: false });
let S = fresh();
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s) return false;
    if (s.v === 2 && s.rest) { S = Object.assign(fresh(), s); S.day = Object.assign(newDay(1), s.day || {}); for (const k in S.rest) S.rest[k].own = { ...OWN0, ...S.rest[k].own }; return true; }
    if (s.own) { S = fresh(); S.money = s.money || 60; S.tut = !!s.tut; S.started = true; S.rest.craiova = { lvl: s.lvl || 1, xp: s.xp || 0, served: s.served || 0, lost: s.lost || 0, own: { ...OWN0, ...s.own } }; return true; }
  } catch (e) {}
  return false;
}
const hadSave = loadSave(), oldDay = !Object.keys(S.day.at).length; // salvările vechi nu au cheltuielile adunate pe secundă
// banii rămași pe mese când ai închis jocul intră în portofel
if (S.tbl > 0) S.money += S.tbl; S.tbl = 0;
const seen0 = S.seen;
let R = S.rest[S.cur] || (S.rest[S.cur] = newRest());
const C = () => city(S.cur);
let awayAt = 0; // când a trecut aplicația în fundal (0 = e pe ecran)
const tableMoney = () => tables.reduce((s, t) => s + (t.money || 0), 0);
const save = () => { S.seen = awayAt || Date.now(); S.tbl = tableMoney(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

const SHOP = [
  { id: 'grill', cat: 'Bucătărie', n: 'Plită nouă', d: 'Încă un loc unde se fac burgeri', max: 4, cost: n => [0, 220, 780, 2400][n] },
  { id: 'fryer', cat: 'Bucătărie', n: 'Friteuză nouă', d: 'Cartofi și Mozza Sticks mai repede', max: 3, cost: n => [0, 280, 1050][n] },
  { id: 'cook', cat: 'Bucătărie', n: 'Bucătar nou', d: 'Fiecare plită și friteuză are nevoie de un bucătar', max: 7, cost: n => Math.round(130 * Math.pow(1.8, n - 2)) },
  { id: 'table', cat: 'Sală', n: 'Masă nouă', d: 'Încă o masă cu 2 locuri', max: 6, cost: n => Math.round(110 * Math.pow(1.7, n - 2)) },
  { id: 'table4', cat: 'Sală', n: 'Masă de 4 persoane', d: 'Transformă o masă: 4 locuri în loc de 2', max: 6, cost: n => Math.round(240 * Math.pow(1.55, n)), lim: () => R.own.table, limT: 'Întâi o masă nouă' },
  { id: 'cashier', cat: 'Personal', n: 'Casier', d: 'Ia comenzile în locul tău', max: 1, cost: () => 320 },
  { id: 'waiter', cat: 'Personal', n: 'Ospătar nou', d: 'Duce mâncarea la mese și strânge banii', max: 4, cost: n => Math.round(400 * Math.pow(1.95, n)) },
  { id: 'cookSpd', cat: 'Viteză', n: 'Bucătari mai rapizi', d: 'Mâncarea iese cu 16% mai repede la fiecare nivel', max: 5, cost: n => Math.round(340 * Math.pow(2.15, n)) },
  { id: 'waitSpd', cat: 'Viteză', n: 'Ospătari mai rapizi', d: 'Merg cu 22% mai repede la fiecare nivel', max: 4, cost: n => Math.round(300 * Math.pow(2.05, n)), lim: () => R.own.waiter ? 9 : 0, limT: 'Întâi un ospătar' },
  { id: 'cashSpd', cat: 'Viteză', n: 'Casier mai rapid', d: 'Ia comenzile cu 28% mai repede la fiecare nivel', max: 3, cost: n => Math.round(460 * Math.pow(2.05, n)), lim: () => R.own.cashier ? 9 : 0, limT: 'Întâi un casier' },
  { id: 'ads', cat: 'Reclamă', n: 'Reclamă pe BIGOS TV', d: 'Mo vorbește despre tine: vin mai mulți clienți, și când ești în alt oraș', max: 5, cost: n => Math.round(550 * Math.pow(2.25, n)) }
];
const shopCost = (it, n) => it.cost(n);

// ---------- economie: zi de lucru, cheltuieli, impozit ----------
const DAY = 150;            // o zi de lucru = 2,5 minute de joc
const INGR = .32;           // ingredientele costă 32% din prețul de vânzare
const TAX = .16;            // impozit pe profit 16%
const DEBT = .05;           // dobândă 5% pe zi la datorie
const WAGE = { cook: 22, cashier: 30, waiter: 26 };
// fenomene zilnice: depind de oraș (munte, mare, Dunăre, câmpie, oraș studențesc, capitală) și de luna reală
function eventsFor(cid) {
  const c = city(cid), has = t => (c.tags || []).includes(t), m = new Date().getMonth() + 1, win = m >= 11 || m <= 3, sum = m >= 6 && m <= 8, L = [];
  const add = (w, e) => L.push([w, e]);
  add(2, { id: 'fest', t: 'Zilele orașului', d: 'Vin cu 35% mai mulți clienți toată ziua.', mul: 1.35, good: 1 });
  add(2, win ? { id: 'snow', t: 'Ninge peste oraș', d: 'Vin cu 15% mai puțini clienți.', mul: .85, fx: 'snow' } : { id: 'rain', t: 'Plouă toată ziua', d: 'Vin cu 20% mai puțini clienți.', mul: .8, fx: 'rain' });
  add(2, { id: 'infl', t: 'Furnizorul a scumpit carnea', d: 'Ingredientele costă cu 25% mai mult azi.', ingr: 1.25 });
  add(1.5, { id: 'fix', t: 'S-a stricat o friteuză', d: 'Ai plătit tehnicianul.' });
  add(1.5, { id: 'insp', t: 'Control sanitar', d: 'Azi vine controlul. Dacă pleacă 3 clienți nervoși, iei amendă!' });
  add(1, { id: 'match', t: 'Meci mare al naționalei', d: 'Lumea vine la burger înainte de meci: +25% clienți.', mul: 1.25, good: 1 });
  if (has('munte')) {
    if (win) { add(6, { id: 'blizzard', t: 'Viscol intens', d: 'Drumurile sunt înzăpezite: vin cu 45% mai puțini clienți.', mul: .55, fx: 'blizzard' }); add(3, { id: 'ski', t: 'Sezonul de schi', d: 'Turiștii de la pârtie vin la burger: +30% clienți.', mul: 1.3, good: 1, fx: 'snow' }); }
    else add(2, { id: 'hike', t: 'Turiști pe munte', d: 'Traseele sunt pline: +20% clienți.', mul: 1.2, good: 1 });
  }
  if (has('mare')) { if (sum) add(7, { id: 'beach', t: 'Sezonul la mare', d: 'Plaja e plină de turiști: +60% clienți!', mul: 1.6, good: 1 }); else add(3, { id: 'storm', t: 'Furtună pe Marea Neagră', d: 'Vânt puternic și ploaie: −30% clienți.', mul: .7, fx: 'rain' }); }
  if (has('dunare')) add(2.5, { id: 'fog', t: 'Ceață densă pe Dunăre', d: 'Orașul e învăluit în ceață: −15% clienți.', mul: .85, fx: 'fog' });
  if (has('campie')) { if (sum) add(4, { id: 'heat', t: 'Caniculă: 40°C la umbră', d: 'Oamenii stau în casă la aer condiționat: −25% clienți.', mul: .75 }); if (win) add(3, { id: 'frost', t: 'Ger și polei', d: 'Străzile sunt alunecoase: −20% clienți.', mul: .8, fx: 'snow' }); }
  if (has('student')) add(2, m === 1 || m === 2 || m === 6 ? { id: 'exam', t: 'Sesiunea de examene', d: 'Studenții învață acasă: −15% clienți.', mul: .85 } : { id: 'stud', t: 'Studenții sunt în oraș', d: 'Căminele sunt pline: +25% clienți.', mul: 1.25, good: 1 });
  if (has('capitala')) { add(3, { id: 'traffic', t: 'Trafic blocat în tot orașul', d: 'Clienții nu ajung la tine: −20%.', mul: .8 }); add(2, { id: 'concert', t: 'Concert mare pe stadion', d: 'Mii de oameni în oraș: +45% clienți.', mul: 1.45, good: 1 }); }
  return L;
}
function rollEvent(cid) {
  const c = city(cid), m = new Date().getMonth() + 1, special = (c.tags || []).some(t => t !== 'student') && (m >= 11 || m <= 3 || (m >= 6 && m <= 8));
  if (Math.random() > (special ? .55 : .4)) return null;
  const L = eventsFor(cid), tot = L.reduce((s, x) => s + x[0], 0); let r = Math.random() * tot;
  for (const [w, e] of L) { if ((r -= w) <= 0) return Object.assign({ city: cid }, e); }
  return null;
}
const EV = () => S.day.ev && S.day.ev.t && S.day.ev.city === S.cur ? S.day.ev : null;
const evMul = id => { const e = EV(); return !!e && e.id === id; };
function costs(r, id) { // cheltuieli fixe pe zi ale unui restaurant
  const c = city(id), m = c.mult, o = r.own;
  const rent = Math.round(35 * m * m);
  const wages = Math.round((o.cook * WAGE.cook + o.cashier * WAGE.cashier + o.waiter * WAGE.waiter) * m);
  const util = Math.round((4 + o.grill * 6 + o.fryer * 5 + (o.table + (o.table4 || 0)) * 1.5) * m);
  const ads = Math.round(o.ads * 14 * m);
  return { rent, wages, util, ads, total: rent + wages + util + ads };
}
const allCosts = () => Object.keys(S.rest).reduce((s, id) => s + costs(S.rest[id], id).total, 0);
// Regula cheltuielilor fixe: fiecare restaurant le plătește pentru fiecare secundă, o singură dată. Cel în care ești le adună aici,
// până la raportul zilei; celelalte le plătesc direct din câștigul lor (netRate). Dacă schimbi orașul, nu scapi de nimic.
const FIXED = ['rent', 'wages', 'util', 'ads'];
function accrue(dt) {
  const c = costs(R, S.cur), k = Math.min(dt, Math.max(0, DAY - S.day.t)) / DAY;
  FIXED.forEach(f => { S.day.due[f] += c[f] * k; }); S.day.at[S.cur] = (S.day.at[S.cur] || 0) + dt;
}
if (oldDay && S.day.t > 0) { const t = S.day.t; S.day.t = 0; accrue(t); S.day.t = t; }
// factura zilei: ce s-a adunat + (dacă ziua nu s-a terminat) restul zilei în restaurantul de acum
function bill(final) {
  const c = costs(R, S.cur), k = final ? 0 : Math.max(0, DAY - S.day.t) / DAY, o = { total: 0 };
  FIXED.forEach(f => { o[f] = Math.round(S.day.due[f] + c[f] * k); o.total += o[f]; });
  return o;
}
// Datoria are o limită (cheltuielile fixe pe o zi și jumătate, minimum 300): sub ea plățile nu te mai coboară, deci poți oricând să-ți revii.
const debtMax = () => Math.max(300, Math.round(allCosts() * 1.5));
function pay(n) { const b = S.money; S.money = Math.max(b - n, Math.min(b, -debtMax())); return b - S.money; }

// venit pasiv pe secundă al unui restaurant (când nu ești în el)
function rate(r, id) {
  const o = r.own, order = [];
  for (let i = 0; i < 4; i++) { if (i < o.grill) order.push('g'); if (i < o.fryer) order.push('f'); }
  const man = order.slice(0, o.cook), g = man.filter(x => x === 'g').length, f = man.filter(x => x === 'f').length;
  const prod = (g * 15 / 4.2 + f * 7.5 / 3.4) / Math.pow(.84, o.cookSpd);
  const seats = (o.table + (o.table4 || 0) * .6) * 60 / 75;
  const staffF = (o.waiter ? .7 + o.waiter * .08 : .35) * (o.cashier ? 1 : .6);
  // reclama pe BIGOS TV aduce mereu mai mult decât costă abonamentul: +5% vânzări și câțiva clienți în plus la fiecare nivel
  return (Math.min(prod, seats * 3) * staffF * .3 * (1 + .05 * o.ads) + .17 * o.ads) * city(id).mult;
}
// profitul pe secundă al unui restaurant în care nu ești (după ingrediente și cheltuielile fixe)
const netRate = (r, id) => rate(r, id) * (1 - INGR) - costs(r, id).total / DAY;
const totalRate = (exceptCur) => Object.keys(S.rest).reduce((s, id) => s + (exceptCur && id === S.cur ? 0 : netRate(S.rest[id], id)), 0);

// ---------- three.js: randare de calitate ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').hidden = true; $('nogl').hidden = false; throw e; }
const DPR = window.devicePixelRatio || 1;
// threejs-performance: telefoanele modeste (≤4 nuclee sau ≤3 GB) pornesc direct cu rezoluția redusă, nu după 4 s de sacadare
const LOW_END = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
let BASE_PR = LOW_END ? Math.min(1.25, DPR) : Math.min(1.75, DPR);
renderer.setPixelRatio(BASE_PR);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#8fd6ff'); scene.fog = new THREE.Fog('#bfe8ff', 55, 120);
function makeEnv() { const p = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(); scene.environment = p.fromScene(room, .04).texture; p.dispose(); room.dispose && room.dispose(); }
makeEnv(); scene.environmentIntensity = .35;
const camera = new THREE.PerspectiveCamera(30, 1, .1, 220);
const tgt = new THREE.Vector3(4.3, 0, 5.4);
let yaw = .555, pitch = .92, dist = 30, userZoom = 1, yawGoal = null;
const DIR = new THREE.Vector3();
function placeCam() { DIR.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); camera.position.copy(tgt).addScaledVector(DIR, dist); camera.lookAt(tgt); }
scene.add(new THREE.HemisphereLight('#e4f4ff', '#a7d46a', 1.35));
const sun = new THREE.DirectionalLight('#fff3dc', 2.3); sun.position.set(-5, 17, 9); sun.target.position.set(5, 0, 6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 55 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#ffe9c8', .6); fill.position.set(14, 8, 18); scene.add(fill);

// ---------- decor (se reconstruiește pe oraș) ----------
let world = null, sides = [];
function plane(parent, w, h, mat, x, y, z, rx = -Math.PI / 2, ry = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.set(rx, ry, 0); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m; }
const logoTex = share(new THREE.TextureLoader().load('../../assets/logo.png', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }));
const logoMat = share(new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, roughness: .5 }));
// prețurile de pe panoul din sală = meniul adevărat (www/menu.js)
function menuPrice(n, def) { try { for (const c of window.BIGOS_MENU) for (const i of c.items) if (i.n === n) return i.p || i.v[0][1]; } catch (e) {} return def; }
function textTex(w, h, f) { return canvasTex(w, h, f); }
function buildWorld() {
  if (world) { scene.remove(world); disposeTree(world); }
  world = new THREE.Group(); scene.add(world); sides = [];
  const th = C().theme, add = o => (world.add(o), o);
  // exterior
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), TEX.grass()); grass.rotation.x = -Math.PI / 2; grass.position.y = -.31; grass.receiveShadow = true; add(grass);
  add(mesh(boxG(W + 20, .12, 2.6), TEX.pavers(), W / 2, -.24, D + 1.5));
  const side = mesh(boxG(2.6, .12, D + 10), TEX.pavers(), W + 1.5, -.24, D / 2 - 1); add(side);
  add(mesh(boxG(W + 20, .14, .14), M('#9aa0a7'), W / 2, -.2, D + 2.8));
  add(mesh(boxG(W + 60, .1, 4.8), TEX.asphalt(), W / 2, -.28, D + 5.2));
  for (let i = -16; i < W + 16; i += 2.2) add(mesh(boxG(1.1, .105, .13), M('#f4f4f4', { roughness: .6 }), i, -.275, D + 5.2, false));
  [[-2.6, 1.5], [-2.8, 6.5], [-2.4, 10.8], [13.2, 1.8], [13.4, 7.5], [-4.2, 14.8], [15.5, 14.8]].forEach(([x, z]) => { const t = Mod.tree(); t.position.set(x, -.3, z); t.scale.setScalar(rnd(1, 1.35)); t.rotation.y = rnd(0, 6); add(t); });
  // pădure de brazi în jur, ca în jocurile tycoon (instanțe, ca să rămână rapid)
  { let seed = 7; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const spots = [];
    for (let i = 0; i < 220 && spots.length < 140; i++) {
      const x = -26 + rr() * 64, z = -24 + rr() * 58;
      const inLot = x > -4 && x < W + 4 && z > -4 && z < D + 3.2, onRoad = z > D + 2.4 && z < D + 8.2, onSide = x > W + .2 && x < W + 3 && z < D + 3;
      if (!(inLot || onRoad || onSide)) spots.push([x, z, .85 + rr() * .7, rr() * 6]);
    }
    const cones = join([[.85, 1.3, 1.05], [.65, 1.1, 1.6], [.42, .85, 2.1]].map(([r, h, y]) => ({ geo: new THREE.ConeGeometry(r, h, 7), mat: null, m: new THREE.Matrix4().makeTranslation(0, y, 0) })), 'plain');
    const parts = [[new THREE.CylinderGeometry(.09, .12, .5, 6), .25, '#7b4f2e'], [cones, 0]];
    const greens = ['#3fae47', '#36a03f', '#4cc055', '#5bc85a'].map(c => new THREE.Color(c));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    parts.forEach(([geo, y, col]) => {
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: col || '#ffffff', flatShading: true, roughness: .85 }), spots.length);
      spots.forEach(([x, z, k, r], n) => { q.setFromAxisAngle(Y, r); sc.setScalar(k); ps.set(x, -.3 + y * k, z); m4.compose(ps, q, sc); im.setMatrixAt(n, m4); if (!col) im.setColorAt(n, greens[n % 4]); });
      im.castShadow = false; im.receiveShadow = false; add(im);
    });
  }
  [[-1.2, D + 2.4], [W + .6, D + 2.4], [W + 2.5, 4]].forEach(([x, z], i) => { const l = Mod.lamp(); l.position.set(x, -.24, z); l.rotation.y = i === 2 ? Math.PI : -Math.PI / 2; add(l); });
  const b1 = Mod.bench(); b1.position.set(6.5, -.24, D + 2.2); b1.rotation.y = Math.PI; add(b1);
  const car1 = Mod.car(pick(['#d33a2c', '#2b6cb0', '#f2f2f2', '#2c2c30', '#ffc72c'])); car1.position.set(-1.5, -.24, D + 4.2); add(car1);
  const car2 = Mod.car(pick(['#3a8f5c', '#9aa0a7', '#c0392b'])); car2.position.set(9.5, -.24, D + 6.2); car2.rotation.y = Math.PI; add(car2);
  // panou BIGOS pe stâlp, cu numele orașului
  const sg = new THREE.Group(); sg.position.set(W + 1.4, -.24, D + 1.2); add(sg);
  sg.add(mesh(cylG(.07, .09, 2.6, 12), M('#1d1d20', { metalness: .8, roughness: .3 }), 0, 1.3, 0));
  sg.add(rbox(1.5, 1.05, .22, .06, '#da291c', 0, 2.9, 0, { roughness: .35, clearcoat: .6 }));
  const sT = textTex(512, 360, (g, w, h) => { g.fillStyle = '#ffc72c'; g.font = '700 120px Oswald,Impact,sans-serif'; g.textAlign = 'center'; g.fillText('BIGOS', w / 2, 150); g.fillStyle = '#fff'; g.font = '700 58px Oswald,Impact,sans-serif'; g.fillText(C().name.toUpperCase(), w / 2, 260); });
  plane(sg, 1.36, .92, new THREE.MeshStandardMaterial({ map: sT, transparent: true, emissive: '#ffffff', emissiveMap: sT, emissiveIntensity: .35 }), 0, 2.9, .115, 0);
  plane(sg, 1.36, .92, new THREE.MeshStandardMaterial({ map: sT, transparent: true, emissive: '#ffffff', emissiveMap: sT, emissiveIntensity: .35 }), 0, 2.9, -.115, 0, Math.PI);
  // placa clădirii și podelele
  add(mesh(boxG(W + .5, .3, D + .5), M('#bfa58a', { roughness: .85 }), W / 2 - .125, -.15, D / 2 - .125));
  plane(world, W, 5.2, TEX.tiles(10 / 4, 5.2 / 4), W / 2, .003, 2.6);
  plane(world, W, D - 5.2, TEX.wood(th.wood, 10 / 4, 6.8 / 4), W / 2, .003, 5.2 + (D - 5.2) / 2);
  add(mesh(boxG(W, .025, .08), M('#8f98a3', { metalness: .9, roughness: .3 }), W / 2, .012, 5.2, false));
  // pereții: varianta înaltă (spre fundal) și cea joasă (spre cameră), se schimbă când rotești camera
  const cream = M('#f3e6cf', { roughness: .85 }), cap = M('#e2c9a1', { roughness: .7 }), low = M('#e9c49a', { roughness: .75 }), lowT = M('#f6dcb7');
  const stripe = (g, w, rot, x, z) => { const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = rot; s.add(mesh(boxG(w, .3, .03), M(th.accent, { roughness: .4, clearcoat: .4 }), 0, .2, 0, false)); s.add(mesh(boxG(w, .05, .035), M('#ffc72c', { roughness: .4 }), 0, .38, 0, false)); g.add(s); };
  const mkSide = (n, tall, short) => { const T = new THREE.Group(), L = new THREE.Group(); T.userData.live = L.userData.live = 1; tall(T); short(L); world.add(T, L); sides.push({ n, T, L }); };
  // spate (z=0)
  mkSide([0, -1], T => {
    T.add(mesh(boxG(W + .25, 2.0, .25), cream, W / 2 - .125, 1.0, -.125)); T.add(mesh(boxG(W + .35, .07, .35), cap, W / 2 - .125, 2.03, -.125));
    plane(T, W, 1.05, TEX.subway(W / 2.2, 1), W / 2, .95, .006, 0);
    stripe(T, W, 0, W / 2, .02);
    plane(T, 1.1, 1.1, logoMat, 5.78, 1.5, .03, 0);
    for (let i = 0; i < 3; i++) { T.add(rbox(1.2, .04, .3, .01, TEX.steel(), 1.0 + i * 1.9 + (i > 1 ? .2 : 0), 1.72, .16)); }
  }, L => { L.add(mesh(boxG(W + .25, .5, .25), low, W / 2 - .125, .25, -.125)); L.add(mesh(boxG(W + .27, .05, .27), lowT, W / 2 - .125, .52, -.125)); });
  // stânga (x=0)
  mkSide([-1, 0], T => {
    T.add(mesh(boxG(.25, 2.0, D), cream, -.125, 1.0, D / 2)); T.add(mesh(boxG(.35, .07, D + .1), cap, -.125, 2.03, D / 2));
    plane(T, 5.2, 1.05, TEX.subway(5.2 / 2.2, 1), .006, .95, 2.6, 0, Math.PI / 2);
    plane(T, D - 5.2, 2.0, TEX.brick((D - 5.2) / 2.2, 2 / 2.2, th.brick), .006, 1.0, 5.2 + (D - 5.2) / 2, 0, Math.PI / 2);
    stripe(T, D, Math.PI / 2, .02, D / 2);
    const menuT = textTex(640, 260, (c, w, h) => {
      c.fillStyle = '#1e1208'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffc72c'; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#ffc72c'; c.font = '700 64px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.fillText('MENIU BIGOS', w / 2, 86);
      c.font = '800 30px Nunito,sans-serif';
      [['BIGOS BURGER', menuPrice('Bigos Burger', 38)], ['CARTOFI BIGOS', menuPrice('Cartofi Bigos', 17)], ['MENIU MOZZA STICKS', menuPrice('Meniu Mozza Sticks', 23)]].forEach(([n, p], i) => { c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(n, 60, 140 + i * 40); c.textAlign = 'right'; c.fillStyle = '#ffc72c'; c.fillText(p + ' LEI', w - 60, 140 + i * 40); });
    });
    T.add(mesh(boxG(.06, 1.06, 2.5), M('#111', { roughness: .4 }), .03, 1.32, 8.3));
    plane(T, 2.4, .98, new THREE.MeshStandardMaterial({ map: menuT, roughness: .35, emissive: '#ffffff', emissiveMap: menuT, emissiveIntensity: .25 }), .065, 1.32, 8.3, 0, Math.PI / 2);
    [[10.7, th.accent], [6.4, '#ffc72c']].forEach(([z, col]) => {
      T.add(mesh(boxG(.05, .64, .54), M('#1e1208'), .03, 1.3, z));
      const t = textTex(160, 200, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = col === '#ffc72c' ? '#da291c' : '#ffc72c'; c.font = '700 40px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.fillText('ZÂMBEȘTE', w / 2, 90); c.font = '700 30px Oswald,sans-serif'; c.fillText('BIGOS TE', w / 2, 130); c.fillText('IUBEȘTE!', w / 2, 165); });
      plane(T, .46, .56, new THREE.MeshStandardMaterial({ map: t, roughness: .5 }), .06, 1.3, z, 0, Math.PI / 2);
    });
    const ck = mesh(cylG(.22, .22, .05, 32), M('#1e1208'), .05, 1.5, 4.3); ck.rotation.z = Math.PI / 2; T.add(ck);
    const fc = mesh(cylG(.18, .18, .06, 32), M('#ffffff', { roughness: .3 }), .06, 1.5, 4.3, false); fc.rotation.z = Math.PI / 2; T.add(fc);
    T.add(mesh(boxG(.02, .12, .02), M('#1e1208'), .1, 1.55, 4.3, false)); T.add(mesh(boxG(.02, .02, .14), M('#da291c'), .1, 1.5, 4.35, false));
  }, L => { L.add(mesh(boxG(.25, .5, D), low, -.125, .25, D / 2)); L.add(mesh(boxG(.27, .05, D + .02), lowT, -.125, .52, D / 2)); });
  // față (z=D) cu ușă și vitrine
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe8f5', transparent: true, opacity: .28, roughness: .03, metalness: 0, clearcoat: 1 });
  const frame = M('#1d1d20', { metalness: .7, roughness: .35 });
  mkSide([0, 1], T => {
    const l1 = DOOR.x - .7 + .25, l2 = W + .25 - (DOOR.x + .7);
    [[-.25 + l1 / 2, l1], [DOOR.x + .7 + l2 / 2, l2]].forEach(([x, w]) => { T.add(mesh(boxG(w, .55, .25), M('#8e4a36', { roughness: .85 }), x, .275, D + .125)); T.add(mesh(boxG(w, .4, .25), cream, x, 1.8, D + .125)); T.add(mesh(boxG(w, .05, .3), frame, x, .57, D + .125)); plane(T, w, 1.0, glass, x, 1.1, D + .125, 0); });
    T.add(mesh(boxG(1.5, .4, .25), cream, DOOR.x, 1.8, D + .125));
    for (let x = .9; x < W; x += 1.6) if (Math.abs(x - DOOR.x) > .8) T.add(mesh(boxG(.06, 1.05, .08), frame, x, 1.1, D + .125));
    T.add(mesh(boxG(W + .5, .07, .35), cap, W / 2, 2.03, D + .125));
  }, L => {
    const l1 = DOOR.x - .7 + .25, l2 = W + .25 - (DOOR.x + .7);
    [[-.25 + l1 / 2, l1], [DOOR.x + .7 + l2 / 2, l2]].forEach(([x, w]) => { L.add(mesh(boxG(w, .5, .22), low, x, .25, D + .11)); L.add(mesh(boxG(w + .02, .05, .24), lowT, x, .52, D + .11)); });
  });
  // dreapta (x=W)
  mkSide([1, 0], T => {
    T.add(mesh(boxG(.25, .55, D + .25), M('#8e4a36', { roughness: .85 }), W + .125, .275, D / 2)); T.add(mesh(boxG(.25, .4, D + .25), cream, W + .125, 1.8, D / 2));
    plane(T, D, 1.0, glass, W + .125, 1.1, D / 2, 0, Math.PI / 2);
    for (let z = .2; z < D; z += 1.6) T.add(mesh(boxG(.08, 1.05, .06), frame, W + .125, 1.1, z));
    T.add(mesh(boxG(.35, .07, D + .5), cap, W + .125, 2.03, D / 2));
  }, L => { L.add(mesh(boxG(.22, .5, D + .2), low, W + .11, .25, D / 2)); L.add(mesh(boxG(.24, .05, D + .22), lowT, W + .11, .52, D / 2)); });
  // preș la intrare
  const mat = textTex(256, 128, (c, w, h) => { c.fillStyle = th.accent; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc72c'; c.font = '700 56px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.fillText('BIGOS', w / 2, 84); });
  plane(world, 1.3, .65, new THREE.MeshStandardMaterial({ map: mat, roughness: .95 }), DOOR.x, .01, D - .45);
  // tejghea
  const cw = new THREE.MeshPhysicalMaterial({ color: th.accent, roughness: .3, clearcoat: .8, clearcoatRoughness: .15 });
  add(rbox(4.0, .82, .78, .05, cw, 2.3, .41, 5.65));
  add(rbox(4.14, .06, .92, .02, M('#2b2b30', { roughness: .15, metalness: .2, clearcoat: 1 }), 2.3, .85, 5.65));
  add(mesh(boxG(4.0, .1, .02), M('#ffc72c', { roughness: .35 }), 2.3, .2, 6.05, false));
  const cT = textTex(512, 64, (c, w) => { c.fillStyle = '#ffc72c'; c.font = '700 50px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.fillText('BIGOS  BURGERS', w / 2, 50); });
  plane(world, 2.6, .33, new THREE.MeshStandardMaterial({ map: cT, transparent: true, roughness: .3, emissive: '#ffc72c', emissiveMap: cT, emissiveIntensity: .25 }), 2.3, .55, 6.05, 0);
  add(rbox(.6, .3, .48, .05, '#26272c', 2.1, 1.03, 5.5, { roughness: .3, metalness: .4 }));
  const scr = mesh(boxG(.5, .3, .03), M('#7fdcff', { emissive: '#2bb0ea', emissiveIntensity: .9, roughness: .05, clearcoat: 1 }), 2.1, 1.32, 5.38); scr.rotation.x = -.35; add(scr);
  add(rbox(.5, .04, .38, .02, '#f2f2f2', 3.3, .9, 5.55, { roughness: .3 }));
  const tray = Mod.burger(); tray.position.set(3.3, .92, 5.55); add(tray);
  // corpuri de iluminat suspendate peste mese (doar ca decor, fără lumini în plus)
  [[.35, 4.75], [.4, 11.55], [9.6, 11.6]].forEach(([x, z]) => { const p = Mod.plant(); p.position.set(x, 0, z); add(p); });
  add(rbox(.42, .55, .42, .06, '#8f98a3', 9.6, .275, 4.6, { metalness: .6, roughness: .35 })); add(rbox(.46, .06, .46, .03, '#4b525b', 9.6, .57, 4.6));
  Mod.bake(world); // tot decorul fix: câteva bucăți mari în loc de sute
  updateSides(true);
}
function updateSides(force, allTall) {
  const cx = Math.sin(yaw), cz = Math.cos(yaw);
  sides.forEach(s => { const out = !allTall && s.n[0] * cx + s.n[1] * cz > .15; if (force || s.out !== out) { s.out = out; s.T.visible = !out; s.L.visible = out; } });
}

// ---------- produse ----------
const TPL = { burger: Mod.burger(), cartofi: Mod.fries(), mozza: Mod.mozza() };
const itemClone = t => TPL[t].clone();

// ---------- stare de joc ----------
let stations = [], tables = [], tbls = [], cust = [], staff = [], queue = [], flies = [];
let spawnT = 2, cashT = 0, saveT = 0, T = 0, passT = 0;
let mode = 'menu'; // menu | play | fp
let paused = true;
const unlocked = () => R.lvl >= 2 ? ['burger', 'cartofi', 'mozza'] : ['burger', 'cartofi'];
const xpNeed = () => 6 + R.lvl * 4;
function mk(kind, x, y) { return { kind, x, y, path: [], walk: 0, look: Mod.look(kind), carry: [], job: null }; }
// scoate un personaj din scenă, din lista de atingeri și din memoria video
function untap(o) { const k = tapables.indexOf(o); if (k >= 0) tapables.splice(k, 1); }
function drop(c) { if (!c.obj) return; scene.remove(c.obj); untap(c.obj); disposeTree(c.obj); c.obj = null; }
// banii de pe mese intră în portofel (sfârșitul zilei, schimbarea orașului)
function bankTables() { const m = tableMoney(); tables.forEach(t => { t.money = 0; }); S.money += m; return m; }
function clearDynamic() {
  stations.forEach(s => { if (s.obj) { scene.remove(s.obj.g); disposeTree(s.obj.g); } if (s.ck) drop(s.ck); });
  tableObjs.forEach(o => scene.remove(o.g)); tableObjs.clear(); tapables.length = 0;
  cust.forEach(drop); staff.forEach(drop); flies.forEach(f => scene.remove(f.obj));
  stations = []; tables = []; tbls = []; cust = []; staff = []; queue = []; flies = []; ovs.forEach(e => e.remove()); ovs.clear();
}
function build() {
  // mesele se refac (obiecte noi): scoatem din scenă mesele vechi, altfel rămân pe ele produse și bani „blocați”
  tableObjs.forEach(o => { scene.remove(o.g); untap(o.g); }); tableObjs.clear();
  const old = stations; stations = [];
  for (let i = 0; i < R.own.grill; i++) stations.push(Object.assign({ type: 'grill', i, prog: 0, stack: [] }, GRILLS[i]));
  for (let i = 0; i < R.own.fryer; i++) stations.push(Object.assign({ type: 'fryer', i, prog: 0, stack: [] }, FRYERS[i]));
  stations.forEach(s => { const o = old.find(q => q.type === s.type && q.i === s.i); if (o) { s.stack = o.stack; s.prog = o.prog; s.obj = o.obj; s.ck = o.ck; s.next = o.next; } });
  const order = [];
  for (let i = 0; i < 4; i++) { const gr = stations.find(s => s.type === 'grill' && s.i === i), fr = stations.find(s => s.type === 'fryer' && s.i === i); if (gr) order.push(gr); if (fr) order.push(fr); }
  order.forEach((s, k) => s.cook = k < R.own.cook);
  // tables = locurile (scaunele), tbls = mesele
  const oldS = tables; tables = []; tbls = [];
  for (let i = 0; i < R.own.table; i++) {
    const P = TABLES[i], four = i < R.own.table4, tb = { i, x: P.x, y: P.y, four, seats: [] }; tbls.push(tb);
    (four ? Mod.SEATS4 : Mod.SEATS2).forEach(q => {
      const id = i + (q.x < 0 ? 'L' : 'R') + (q.z > 0 ? 1 : 0), s = oldS.find(o => o.id === id) || { id, cust: null, money: 0, plate: null };
      Object.assign(s, { tb, sx: P.x + q.x, sy: P.y + q.z, face: q.x < 0 ? Math.PI / 2 : -Math.PI / 2, topX: P.x + q.x * .3, topY: P.y + q.z, gap: gapNear(P.y + (four && q.z < 0 ? -1 : 1)) });
      tb.seats.push(s); tables.push(s);
      if (s.cust && (s.cust.state === 'waitFood' || s.cust.state === 'eat')) { s.cust.x = s.sx; s.cust.y = s.sy; }
    });
  }
  const keep = staff.filter(s => s.kind === 'waiter');
  staff.filter(s => s.kind !== 'waiter').forEach(drop);
  staff = keep.slice(0, R.own.waiter);
  for (let i = staff.length; i < R.own.waiter; i++) staff.push(mk('waiter', AISLE + .3, LANE_K + .05));
  if (R.own.cashier) { const c = mk('cashier', QX, 4.78); c.face = 0; staff.push(c); }
  const extra = R.own.cook - stations.filter(s => s.cook).length;
  for (let i = 0; i < extra; i++) { const c = mk('idlecook', 2.7 + i * .7, 4.45); c.face = 0; staff.push(c); }
}
function openRestaurant(id) {
  const left = bankTables();
  S.cur = id; R = S.rest[id] || (S.rest[id] = newRest());
  clearDynamic(); buildWorld(); build(); bump();
  for (let i = 0; i < 3; i++) { spawn(); const c = queue[queue.length - 1], p = qPos(i); c.x = p.x; c.y = p.y; c.path = []; c.arrived = true; c.face = Math.PI; }
  stations.forEach(s => { if (s.cook) s.stack.push(s.type === 'grill' ? 'burger' : 'cartofi'); });
  $('cityN').textContent = C().name;
  save();
  if (left > 0) setTimeout(() => floatScreen(`+${fmt(left)} de pe mese`, '#2e8a1a'), 300);
}

// ---------- logică ----------
function setPath(c, pts) { c.path = pts.map(p => ({ x: p.x, y: p.y })); }
const inDining = p => p.x > AISLE + .15 && p.y > 5.25;
function routeTo(c, to) {
  const pts = []; let cur = { x: c.x, y: c.y };
  // din zona meselor ieșim mereu pe culoarul dintre rânduri, apoi pe culoarul principal
  if (inDining(c)) {
    const g = c.gap != null ? c.gap : gapNear(c.y); pts.push({ x: c.x, y: g });
    if (inDining(to) && Math.abs((to.gap != null ? to.gap : gapNear(to.y)) - g) < .01) { pts.push({ x: to.x, y: g }, to); c.gap = to.gap; setPath(c, pts); return; }
    pts.push({ x: AISLE, y: g }); cur = { x: AISLE, y: g };
  }
  const toD = inDining(to), dst = toD ? { x: AISLE, y: to.gap != null ? to.gap : gapNear(to.y) } : to;
  const fK = cur.y < 5.2, tK = dst.y < 5.2;
  if (fK) pts.push({ x: cur.x, y: LANE_K });
  if (fK && tK) pts.push({ x: dst.x, y: LANE_K });
  else if (fK && !tK) pts.push({ x: AISLE, y: LANE_K }, { x: AISLE, y: dst.y });
  else if (!fK && tK) pts.push({ x: AISLE, y: cur.y }, { x: AISLE, y: LANE_K }, { x: dst.x, y: LANE_K });
  else pts.push({ x: AISLE, y: cur.y }, { x: AISLE, y: dst.y });
  pts.push(dst);
  if (toD) pts.push({ x: to.x, y: dst.y }, to);
  c.gap = toD ? (to.gap != null ? to.gap : gapNear(to.y)) : null;
  setPath(c, pts);
}
function move(c, dt, sp) {
  c.moving = false;
  while (c.path.length && dt > 0) {
    const t = c.path[0], dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy), st = sp * dt;
    c.moving = true; c.walk += dt; if (d > .001) c.face = Math.atan2(dx, dy);
    if (d <= st) { c.x = t.x; c.y = t.y; c.path.shift(); dt -= d / sp; } else { c.x += dx / d * st; c.y += dy / d * st; dt = 0; }
  }
  return !c.path.length;
}
const qPos = i => ({ x: QX, y: QY + i * QSTEP });
const price = t => Math.round(PROD[t].p * C().mult);
const orderValue = c => c.order.reduce((s, x) => s + price(x), 0);
function spawn() {
  const types = unlocked(), n = 1 + (Math.random() < .55 ? 1 : 0) + (R.lvl >= 3 && Math.random() < .35 ? 1 : 0);
  const order = []; for (let i = 0; i < n; i++) order.push(i === 0 && Math.random() < .7 ? 'burger' : pick(types));
  const c = mk('customer', DOOR.x, DOOR.y + .6); c.order = order; c.got = order.map(() => false);
  c.rush = R.lvl >= 2 && Math.random() < Math.min(.3, .12 + R.lvl * .015); // client nervos: răbdare scurtă, plătește +50%
  if (c.rush) { c.look.shirt = '#2b2b30'; c.look.style = 'short'; }
  c.state = 'queue'; c.max = c.pat = c.rush ? 22 : 40; c.arrived = false;
  queue.push(c); cust.push(c);
  setPath(c, [{ x: DOOR.x, y: QY + (queue.length - 1) * QSTEP }, qPos(queue.length - 1)]);
}
const freeTable = () => tables.find(t => !t.cust && !t.money);
function takeOrder(byTap) {
  const c = queue[0];
  if (!c || !c.arrived) return false;
  const t = freeTable();
  if (!t) { if (byTap) disaster('Nu mai e nicio masă liberă!', 'Strânge banii de pe mese sau cumpără o masă nouă.'); return false; }
  queue.shift(); t.cust = c; c.table = t; c.state = 'toTable'; c.max = c.pat = c.rush ? 25 : 46;
  routeTo(c, { x: t.sx, y: t.sy, gap: t.gap });
  queue.forEach((q, i) => { q.arrived = false; setPath(q, [qPos(i)]); });
  Audio.play(byTap ? 'register' : 'order', byTap ? 1 : .5);
  if (byTap) floatText(QX, 1.7, 5.7, 'Comandă!', '#da291c');
  return true;
}
const avail = type => stations.reduce((n, s) => n + s.stack.filter(x => x === type).length, 0);
// ospătarul a rămas cu mâncare în mână (clientul a plecat etc.): o duce înapoi în teanc, nu se aruncă
function giveBack(list) {
  list.forEach(t => {
    const L = stations.filter(s => s.type === (t === 'burger' ? 'grill' : 'fryer')).sort((a, b) => a.stack.length - b.stack.length);
    if (L[0]) L[0].stack.push(t);
  });
}
function takeFrom(type) { const s = stations.filter(s => s.stack.includes(type)).sort((a, b) => b.stack.length - a.stack.length)[0]; if (!s) return null; s.stack.splice(s.stack.lastIndexOf(type), 1); return s; }
const stackPos = s => ({ x: s.x + 1.55, y: s.y + .55 });
function serveTap(c) {
  if (c.state !== 'waitFood') return;
  let any = false, missing = false;
  c.order.forEach((t, i) => {
    if (c.got[i] || (c.reserved && c.reserved[i])) return;
    const s = takeFrom(t);
    if (!s) { missing = true; return; }
    any = true; c.got[i] = true; const sp = stackPos(s);
    fly(t, new THREE.Vector3(sp.x, .9, sp.y), new THREE.Vector3(c.table.topX, .7, c.table.topY), () => checkDone(c));
  });
  if (any) Audio.play('serve');
  else if (missing) disaster('Mâncarea nu e gata!', 'Așteaptă bucătarii sau cumpără plite, friteuze și bucătari.');
}
function checkDone(c) { if (c.state !== 'waitFood' || !c.got.every(Boolean)) return; c.state = 'eat'; c.eatT = 8; c.table.plate = c.order.slice(); Audio.play('pop', .7); }
function collect(t) {
  if (!t.money) return;
  const m = t.money; t.money = 0; S.money += m; Audio.play('coin'); misAdd('cash', m);
  floatText(t.x + .65, 1.3, t.y + .4, '+' + fmt(m), '#2e8a1a');
  bump(); save();
}
function leave(c, angry) {
  c.state = 'leave'; c.angry = !!angry;
  if (c.table) { if (c.table.cust === c) c.table.cust = null; if (angry) c.table.plate = null; }
  const qi = queue.indexOf(c);
  if (qi >= 0) { queue.splice(qi, 1); queue.forEach((q, i) => { q.arrived = false; setPath(q, [qPos(i)]); }); setPath(c, [{ x: c.x + .6, y: c.y }, { x: c.x + .6, y: DOOR.y - .4 }, { x: DOOR.x, y: DOOR.y + .6 }]); }
  else routeTo(c, { x: DOOR.x, y: DOOR.y + .6 });
  if (angry) {
    R.lost++; S.day.lost++;
    // penalizare: clientul nemulțumit cere despăgubire
    const pen = Math.max(0, Math.min(Math.floor(S.money), Math.round(orderValue(c) * (qi >= 0 ? .6 : 1) * (c.rush ? 1.5 : 1))));
    if (pen > 0) { S.money -= pen; S.day.pen += pen; floatText(c.x, 1.9, c.y, '-' + fmt(pen), '#e5392b'); Audio.play('penalty'); }
    const tip = !R.own.cashier && qi >= 0 ? 'Atinge IA COMANDA deasupra clientului de la casă – sau angajează un casier.'
      : qi >= 0 ? 'Coada e prea lungă: cumpără mese noi și strânge banii de pe mese.'
        : !R.own.waiter ? 'Du mâncarea la masă: atinge clientul. Un ospătar te-ar ajuta mult!' : 'Bucătăria nu ține pasul: mai multe plite, friteuze și bucătari!';
    disaster(pen > 0 ? `Client plecat flămând! −${fmt(pen)}` : 'Un client a plecat flămând!', tip);
    bump(); save();
  }
}
function update(dt) {
  T += dt;
  spawnT -= dt;
  if (spawnT <= 0) { spawnT = Math.max(1.8, 6.2 - R.lvl * .35) * Math.pow(.86, R.own.ads) / Math.sqrt(C().mult) * rnd(.7, 1.25) / ((EV() || {}).mul || 1); if (queue.length < QMAX && cust.length < 24) spawn(); }
  const spd = Math.pow(.84, R.own.cookSpd);
  stations.forEach(s => {
    if (!s.cook || s.stack.length >= STACK_MAX) return;
    if (!s.next) s.next = s.type === 'grill' ? 'burger' : fryChoice();
    s.prog += dt / ((s.type === 'grill' ? 4.2 : 3.4) * spd);
    if (s.prog >= 1) { s.prog = 0; S.day.ingr += pay(price(s.next) * INGR * ((EV() || {}).ingr || 1)); s.stack.push(s.next); s.next = null; }
  });
  if (!R.own.cashier && queue[0] && queue[0].arrived && !queue[0].told) { queue[0].told = 1; say('Un client așteaptă la casă să comande.'); }
  if (R.own.cashier) { cashT -= dt; if (cashT <= 0 && queue[0] && queue[0].arrived && freeTable()) { takeOrder(false); cashT = 1.5 * Math.pow(.72, R.own.cashSpd); } }
  for (const c of cust) {
    const sp = 1.7;
    if (c.state === 'queue') { if (move(c, dt, sp)) { c.arrived = true; c.face = Math.PI; } c.pat -= dt * (queue.indexOf(c) === 0 ? 1 : .55); if (c.pat <= 0) leave(c, true); }
    else if (c.state === 'toTable') { if (move(c, dt, sp)) c.state = 'waitFood'; }
    else if (c.state === 'waitFood') { c.pat -= dt; if (c.pat <= 0) leave(c, true); }
    else if (c.state === 'eat') {
      c.eatT -= dt;
      if (c.eatT <= 0) {
        const t = c.table, sum = Math.round(orderValue(c) * (c.rush ? 1.5 : 1)), tip = c.pat / c.max > .6 ? Math.round(sum * .2) : 0;
        t.money += sum + tip; S.day.inc += sum + tip; t.plate = null; t.cust = null; R.served++; R.xp++;
        misServed(c, tip);
        if (R.xp >= xpNeed()) levelUp();
        bump(); leave(c, false);
      }
    } else if (c.state === 'leave') { if (move(c, dt, sp * 1.15)) c.gone = true; }
  }
  cust.filter(c => c.gone).forEach(drop);
  cust = cust.filter(c => !c.gone);
  staff.forEach(w => { if (w.kind === 'waiter') waiterTick(w, dt); });
  flies.forEach(f => { f.t += dt; if (f.t >= f.d && !f.fin) { f.fin = 1; scene.remove(f.obj); f.done && f.done(); } });
  flies = flies.filter(f => !f.fin);
  // venit pasiv din celelalte restaurante
  passT += dt; if (passT >= 1) { const r = totalRate(true) * passT; passT = 0; if (r < 0) S.day.pas -= pay(-r); else { S.money += r; S.day.pas += r; } }
  accrue(dt); S.day.t += dt; if (S.day.t >= DAY && mode === 'play') endDay();
  saveT += dt; if (saveT > 4) { saveT = 0; save(); }
  // prea mulți clienți → scena din perspectiva casierului
  if (queue.length >= 5 && queue[0] && queue[0].arrived && queue[0].pat / queue[0].max < .55 && performance.now() - fpLast > 120000 && S.tut && !window.__noFP) startFP();
}
function fryChoice() {
  if (R.lvl < 2) return 'cartofi';
  const need = { cartofi: 0, mozza: 0 };
  cust.forEach(c => { if (c.order) c.order.forEach((t, i) => { if (!c.got[i] && need[t] !== undefined) need[t]++; }); });
  const d1 = need.cartofi - avail('cartofi'), d2 = need.mozza - avail('mozza');
  return d2 > d1 ? 'mozza' : d1 > d2 ? 'cartofi' : (avail('mozza') < avail('cartofi') ? 'mozza' : 'cartofi');
}
// câte porții sunt promise deja ospătarilor (încă în teanc, nu în mâna lor)
const promised = type => staff.reduce((n, w) => n + (w.job && w.job.todo ? w.job.todo.filter(t => t === type).length : 0), 0);
// primul client (în ordinea venirii) pentru care există TOATĂ comanda; porțiile gata se țin pentru cei veniți mai devreme
function nextToServe() {
  const free = {}, left = t => free[t] === undefined ? (free[t] = avail(t) - promised(t)) : free[t];
  for (const c of cust) {
    if (c.state !== 'waitFood' || c.waiter) continue;
    const need = c.order.filter((t, i) => !c.got[i]); if (!need.length) continue;
    const ok = need.every(t => need.filter(x => x === t).length <= left(t));
    if (ok) return c;
    need.forEach(t => { free[t] = left(t) - 1; });
  }
  return null;
}
function waiterTick(w, dt) {
  const sp = 2.0 * (1 + R.own.waitSpd * .22), j = w.job;
  if (!j) {
    const c = nextToServe();
    if (c) { c.waiter = w; c.reserved = c.order.map((t, i) => !c.got[i]); w.job = { type: 'serve', c, todo: c.order.map((t, i) => c.got[i] ? null : t).filter(Boolean) }; nextPick(w); return; }
    const t = tables.find(t => t.money && !t.claim);
    if (t) { t.claim = w; w.job = { type: 'money', t }; routeTo(w, { x: t.topX, y: t.gap, gap: t.gap }); return; }
    const home = { x: AISLE + .3 + staff.filter(s => s.kind === 'waiter').indexOf(w) * .4, y: 5.0 };
    if (!w.path.length && Math.hypot(w.x - home.x, w.y - home.y) > .2) routeTo(w, home);
    if (move(w, dt, sp)) w.face = 0;
    return;
  }
  if (j.type === 'money') { if (move(w, dt, sp)) { w.face = j.t.gap > j.t.tb.y ? Math.PI : 0; collect(j.t); j.t.claim = null; w.job = null; } return; }
  const c = j.c;
  if (c.state !== 'waitFood') { giveBack(w.carry); w.carry = []; c.waiter = null; c.reserved = null; w.job = null; return; }
  if (move(w, dt, sp)) {
    if (j.stage === 'pick') {
      w.face = Math.PI;
      const s = takeFrom(j.want);
      if (s) { w.carry.push(j.want); j.todo.splice(j.todo.indexOf(j.want), 1); nextPick(w); }
      else { j.wait = (j.wait || 0) + dt; if (j.wait > 6) { giveBack(w.carry); c.waiter = null; c.reserved = null; w.carry = []; w.job = null; } }
    } else if (j.stage === 'deliver') {
      w.face = c.table.gap > c.table.tb.y ? Math.PI : 0;
      w.carry.forEach(t => { const i = c.order.findIndex((x, k) => x === t && !c.got[k]); if (i >= 0) c.got[i] = true; else giveBack([t]); });
      w.carry = []; c.waiter = null; c.reserved = null; w.job = null; Audio.play('serve', .6); checkDone(c);
    }
  }
}
function nextPick(w) {
  const j = w.job;
  if (j.todo.length) {
    const want = j.todo[0], s = stations.filter(s => s.stack.includes(want)).sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y))[0] || stations.find(s => s.type === (want === 'burger' ? 'grill' : 'fryer'));
    j.stage = 'pick'; j.want = want; j.wait = 0;
    const sp = stackPos(s); routeTo(w, { x: sp.x, y: sp.y + .7 });
  } else { j.stage = 'deliver'; routeTo(w, { x: j.c.table.topX, y: j.c.table.gap, gap: j.c.table.gap }); }
}
// ---------- sfârșitul zilei: raportul financiar ----------
const evIcon = e => !e ? '' : e.fx === 'blizzard' ? '🌨️' : e.fx === 'snow' ? '❄️' : e.fx === 'rain' ? '🌧️' : e.fx === 'fog' ? '🌫️' : e.id === 'heat' ? '🔥' : e.good ? '🎉' : '⚠️';
function dayLines(final) {
  const D = S.day, c = bill(final), m = C().mult;
  const fine = evMul('insp') && D.lost >= 3 ? Math.round(70 * m) : 0;
  const interest = S.money < 0 ? Math.round(-S.money * DEBT) : 0;
  const profit = D.inc + D.pas - D.ingr - D.pen - (D.fix || 0) - c.total - fine;
  const tax = profit > 0 ? Math.round(profit * TAX) : 0;
  const o = R.own, staffTxt = [o.cook && ro(o.cook, 'bucătar', 'bucătari'), o.cashier && 'casier', o.waiter && ro(o.waiter, 'ospătar', 'ospătari')].filter(Boolean).join(', ');
  const L = [
    ['Vânzări și bacșiș', D.inc, ''],
    Object.keys(S.rest).length > 1 && Math.round(D.pas) && ['Alte restaurante (net)', D.pas, 'după ingredientele și cheltuielile lor'],
    ['Ingrediente', -D.ingr, evMul('infl') ? 'carnea e mai scumpă azi' : '32% din prețul produselor gătite'],
    D.pen && ['Despăgubiri clienți', -D.pen, 'clienți plecați flămânzi'],
    D.fix && ['Reparație friteuză', -D.fix, ''],
    ['Salarii', -c.wages, staffTxt],
    ['Chirie', -c.rent, Object.keys(D.at).length > 1 ? 'după timpul din fiecare oraș' : C().name],
    ['Curent, gaz, apă', -c.util, 'plite, friteuze, sală'],
    c.ads && ['Abonament BIGOS TV', -c.ads, 'reclama la Mo'],
    fine && ['Amendă control sanitar', -fine, `${ro(D.lost, 'client', 'clienți')} au plecat nervoși`],
    ['Impozit pe profit 16%', -tax, profit > 0 ? '' : 'fără profit, fără impozit'],
    interest && ['Dobândă la datorie 5%', -interest, 'ești pe minus']
  ].filter(Boolean);
  const net = L.reduce((s, l) => s + l[1], 0);
  return { L, net, pay: c.total + tax + interest + fine, profit };
}
function dayReport(final) {
  const lines = dayLines(final), L = lines.L, D = S.day, el = $('day'); let net = lines.net;
  if (final) { const help = lines.pay - pay(lines.pay); if (Math.round(help) > 0) { L.push(['Ajutor de la BIGOS', help, `datoria se oprește la ${fmt(debtMax())}`]); net += help; } if (D.inc > 0 && !D.lost) misAdd('clean', 1); if (net > 0) misAdd('profit', 1); }
  const row = ([n, v, d]) => { const r = Math.round(v); return `<div class="dl${r < 0 ? ' neg' : r ? '' : ' zero'}"><div><b>${n}</b>${d ? `<small>${esc(d)}</small>` : ''}</div><span>${r < 0 ? '−' : r ? '+' : ''}${fmt(Math.abs(r))}</span></div>`; };
  let next = '';
  if (final) {
    S.day = newDay(D.n + 1);
    const ev = rollEvent(S.cur);
    if (ev) {
      S.day.ev = ev;
      if (ev.id === 'fix') { S.day.fix = Math.round(rnd(40, 90) * C().mult); S.day.fix = Math.round(pay(S.day.fix)); }
      const txt = ev.id === 'fix' ? `${ev.d} −${fmt(S.day.fix)}` : ev.d;
      next = `<div class="dev${ev.good ? ' good' : ''}"><b>${evIcon(ev)} Ziua ${S.day.n} în ${esc(C().name)}: ${ev.t}</b><span>${txt}</span></div>`;
    }
  }
  el.querySelector('.dh').innerHTML = `<img alt="Mo" src="${MOIMG[net >= 0 ? 'happy' : 'facepalm']}"><div><h2>${final ? `Ziua ${D.n} s-a încheiat` : `Ziua ${D.n} · în curs`}</h2><p>${final ? (net >= 0 ? 'Bravo, ai făcut profit!' : 'Zi pe pierdere. Servește mai mulți clienți!') : 'Cheltuielile fixe se plătesc la sfârșitul zilei.'}</p></div>`;
  el.querySelector('.dls').innerHTML = (EV() && !final ? `<div class="dev${EV().good ? ' good' : ''}"><b>${evIcon(EV())} Azi: ${EV().t}</b><span>${EV().d}</span></div>` : '') + L.map(row).join('') +
    `<div class="dl tot${net < 0 ? ' neg' : ''}"><div><b>${final ? 'Profit net' : 'Profit estimat'}</b></div><span>${net < 0 ? '−' : '+'}${fmt(Math.abs(Math.round(net)))}</span></div>` +
    (S.money < 0 ? `<div class="debt">Ești pe datorie: ${fmt(S.money)}. Banca ia 5% dobândă pe zi și nu poți cumpăra nimic până nu scapi de ea.</div>` : '') + next;
  $('dayOk').textContent = final ? `Începe ziua ${S.day.n}` : 'Înapoi la joc';
  el.hidden = false; paused = true;
  if (final) { Audio.play(net >= 0 ? 'levelup' : 'penalty', .8); save(); say(`Ziua ${D.n} s-a încheiat. Profit net: ${fmt(Math.round(net))}.`); }
  kfocus('dayOk');
}
let freshDay = false;
// zi nouă = clienți noi: banii rămași pe mese intră în portofel, clienții pleacă, sala e goală, la ușă vin 3 clienți
function newDayReset() {
  bankTables(); tables.forEach(s => { s.plate = null; s.cust = null; s.claim = null; });
  cust.forEach(drop); cust = []; queue = []; flies.forEach(f => scene.remove(f.obj)); flies = [];
  staff.forEach(w => { giveBack(w.carry); w.job = null; w.carry = []; });
  for (let i = 0; i < 3; i++) { spawn(); const c = queue[queue.length - 1], p = qPos(i); c.x = p.x; c.y = p.y; c.path = []; c.arrived = true; c.face = Math.PI; }
  spawnT = 3; save();
}
function endDay() { freshDay = true; if (!$('dis').hidden) hideMo(); $('shop').hidden = true; dayReport(true); }
$('dayOk').onclick = () => { $('day').hidden = true; if (freshDay) { freshDay = false; newDayReset(); } if (mode === 'play') { paused = false; last = performance.now(); } bump(); };
$('dayB').onclick = () => { if (mode === 'play') { Audio.play('click'); dayReport(false); } };
function levelUp() {
  R.xp = 0; R.lvl++; const bonus = Math.round(R.lvl * 15 * C().mult); S.money += bonus; Audio.play('levelup');
  const msg = R.lvl === 2 ? 'Clienții pot comanda acum și Mozza Sticks – le fac friteuzele.' : R.lvl === 3 ? 'Vin comenzi mai mari: până la 3 produse.' : nextCityHint() || 'Vin tot mai mulți clienți. Extinde bucătăria!';
  moSay('happy', `Nivelul ${R.lvl}! Bonus ${fmt(bonus)}`, msg, 3800); save();
}
function nextCityHint() { const owned = Object.keys(S.rest).length, cheap = CITIES.filter(c => !S.rest[c.id]).map(c => cityCost(c, owned)).sort((a, b) => a - b)[0]; return cheap ? `Strânge ${fmt(cheap)} și deschide un restaurant BIGOS în alt oraș, din Meniu!` : ''; }
function buy(id) {
  const it = SHOP.find(s => s.id === id), n = R.own[id];
  if (n >= it.max || (it.need && !R.own[it.need])) return;
  if (it.lim && n >= it.lim()) { floatScreen(it.limT, '#da291c'); return; }
  const c = shopCost(it, n);
  if (S.money < c) { disaster(S.money < 0 ? 'Ești pe datorie!' : 'N-ai destui bani!', S.money < 0 ? 'Întâi scapă de datorie: servește clienți. Banca îți ia dobândă în fiecare zi.' : 'Servește clienți și strânge banii de pe mese.'); return; }
  S.money -= c; R.own[id]++; Audio.play('buy'); build(); bump(); save(); renderShop();
  const p = id === 'grill' ? GRILLS[R.own.grill - 1] : id === 'fryer' ? FRYERS[R.own.fryer - 1] : id === 'table' ? TABLES[R.own.table - 1] : null;
  const tp = id === 'table4' ? TABLES[R.own.table4 - 1] : null, ox = id === 'table' || id === 'table4' ? 0 : .6, oz = ox ? .5 : 0, q = p || tp;
  if (q) { floatText(q.x + ox, 1.6, q.y + oz, it.n + '!', '#da291c'); puff(q.x + ox, q.y + oz); }
  else floatScreen(it.n + '!', '#da291c');
}

// ---------- obiecte 3D sincronizate ----------
const smokeTex = share(canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }));
const smokeMat = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: .5 });
const PAT = ['#b4685a', '#7f4220', '#4a250f'].map(c => M(c, { roughness: .9 }));
// teancul de mâncare: o singură desenare pentru fiecare fel de produs (instanțe)
const STACK_CAP = 24, MX = new THREE.Matrix4(), MY = new THREE.Matrix4();
function drawStack(o, stack) {
  let y = 0; const n = {};
  for (const t of stack.slice(0, STACK_CAP)) {
    if (!o.inst[t]) o.inst[t] = TPL[t].children.map(c => { c.updateMatrix(); const im = new Mod.UInst(c.geometry, c.material, STACK_CAP); im.castShadow = c.castShadow; im.receiveShadow = true; im.userData.m = c.matrix.clone(); o.stackG.add(im); return im; });
    const k = n[t] = (n[t] || 0) + 1, i = o.nst++;
    MX.makeRotationY(i * .35).setPosition(0, y, 0);
    o.inst[t].forEach(im => im.setMatrixAt(k - 1, MY.multiplyMatrices(MX, im.userData.m)));
    y += Mod.ITEM_H[t];
  }
  o.nst = 0;
  for (const t in o.inst) o.inst[t].forEach(im => { im.count = n[t] || 0; im.visible = im.count > 0; im.instanceMatrix.needsUpdate = true; if (im.count) im.computeBoundingSphere(); });
}
function stationObj(s) {
  const o = s.type === 'grill' ? Mod.grill(true) : Mod.fryer(true);
  o.g.position.set(s.x, 0, s.y); scene.add(o.g);
  o.stackG = new THREE.Group(); o.stackG.position.set(1.55, .06, .55); o.g.add(o.stackG); o.sig = ''; o.inst = {}; o.nst = 0;
  o.smoke = []; if (s.type === 'grill') for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(smokeMat.clone()); sp.scale.setScalar(.4); o.g.add(sp); o.smoke.push(sp); }
  return o;
}
function syncStation(s, dt) {
  if (!s.obj) s.obj = stationObj(s);
  const o = s.obj, cooking = s.cook && s.stack.length < STACK_MAX;
  const sig = s.stack.join(',');
  if (sig !== o.sig) { o.sig = sig; drawStack(o, s.stack); }
  if (s.type === 'grill') {
    o.u.patties.forEach((p, i) => { p.visible = cooking && i < 3; const k = Math.min(1, s.prog * 1.4 + i * .15); p.material = PAT[k > .6 ? 2 : k > .3 ? 1 : 0]; });
    o.smoke.forEach((sp, i) => { sp.visible = cooking; const t = (T * .55 + i / 3) % 1; sp.position.set(.35 + i * .27, .95 + t * 1.1, .5 + Math.sin(T * 2 + i) * .08); sp.material.opacity = .4 * (1 - t); sp.scale.setScalar(.25 + t * .5); });
  } else o.u.baskets.forEach((b, i) => { b.position.y = cooking ? .82 + Math.sin(T * 9 + i) * .008 : .93; });
  if (s.cook) {
    if (!s.ck) { s.ck = mk('cook', s.x + .62, s.y + 1.45); if (s.type === 'grill' && s.i === 0) { s.ck.main = true; s.ck.look = chefLook(CHEF); } }
    if (s.ck.main && s.ck.obj && !s.ck.obj.userData.tap) { s.ck.obj.userData.tap = () => openChef(); tapables.push(s.ck.obj); }
    s.ck.x = s.x + .62; s.ck.y = s.y + 1.45; s.ck.face = Math.PI; s.ck.working = cooking;
    syncPerson(s.ck, dt);
  } else if (s.ck) { drop(s.ck); s.ck = null; }
  if (mode === 'fp') return;
  const k = 'st' + s.type + s.i;
  if (s.ck && s.ck.main) ov('chefN', 'ctag', CHEF_HAT + esc(CHEF.name), s.ck.x, 2.12, s.ck.y, () => openChef(), null, `${CHEF.name}, bucătarul tău: schimbă-i aspectul`);
  if (!s.cook) ov(k, 'tag gray', 'Fără bucătar', s.x + .62, 1.45, s.y + .55);
  else if (s.stack.length >= STACK_MAX) ov(k, 'maxl', 'MAX!', s.x + 1.55, .2 + s.stack.reduce((a, t) => a + Mod.ITEM_H[t], 0) + .25, s.y + .55);
  else ov(k, 'prog', '<i></i>', s.x + .62, 1.3, s.y + .3, null, e => e.firstChild.style.width = (s.prog * 100).toFixed(1) + '%');
}
const tableObjs = new Map(), tapables = [];
function syncTable(tb) {
  let o = tableObjs.get(tb);
  if (o && o.four !== tb.four) { scene.remove(o.g); untap(o.g); tableObjs.delete(tb); o = null; }
  if (!o) {
    o = { g: Mod.table(C().theme.wood, tb.four), four: tb.four, seat: new Map() }; o.g.position.set(tb.x, 0, tb.y); scene.add(o.g); tableObjs.set(tb, o);
    o.g.userData.tap = () => { const m = tb.seats.filter(s => s.money); if (m.length) m.forEach(collect); else { const w = tb.seats.find(s => s.cust && s.cust.state === 'waitFood'); if (w) serveTap(w.cust); } };
    tapables.push(o.g);
  }
  let sum = 0;
  tb.seats.forEach(s => {
    let q = o.seat.get(s.id);
    if (!q) { q = { mg: new THREE.Group(), pg: new THREE.Group(), mk: -1, pk: '' }; q.mg.position.set(s.topX - tb.x, .64, s.topY - tb.y); q.pg.position.copy(q.mg.position); q.mg.scale.setScalar(tb.four ? .7 : .85); o.g.add(q.mg, q.pg); o.seat.set(s.id, q); }
    const n = s.money ? Math.min(tb.four ? 4 : 6, Math.ceil(s.money / (9 * C().mult))) : 0;
    if (n !== q.mk) { q.mk = n; q.mg.clear(); if (n) { const m = Mod.money(n); m.rotation.y = Math.PI / 2; q.mg.add(m); } }
    const pk = (s.plate || []).join(',');
    if (pk !== q.pk) { q.pk = pk; q.pg.clear(); (s.plate || []).forEach((ty, i, a) => { const it = itemClone(ty); it.scale.multiplyScalar(tb.four ? .75 : .9); it.position.z = (i - (a.length - 1) / 2) * (tb.four ? .2 : .3); q.pg.add(it); }); }
    sum += s.money || 0;
  });
  if (sum && mode !== 'fp') ov('mt' + tb.i, 'mtag', '<span class="bills sm"><i></i><i></i></span>+' + fmt(sum), tb.x, 1.3, tb.y, () => tb.seats.filter(s => s.money).forEach(collect), null, `Strânge banii de pe masa ${tb.i + 1}: ${fmt(sum)}`);
}
function syncPerson(c, dt) {
  if (!c.obj) {
    c.obj = Mod.person(c.kind, c.look); scene.add(c.obj); c.obj.rotation.y = c.face || 0;
    if (c.kind === 'customer') { c.obj.userData.tap = () => { if (queue[0] === c && c.arrived && !R.own.cashier) takeOrder(true); else if (c.state === 'waitFood') serveTap(c); }; tapables.push(c.obj); }
  }
  const o = c.obj, u = o.userData.u, sit = c.state === 'waitFood' || c.state === 'eat';
  o.visible = !(mode === 'fp' && c.kind === 'cashier');
  const sf = sit && c.table ? c.table.face : null;
  o.position.set(c.x + (sf != null ? Math.sin(sf) * .05 : 0), sit ? .1 : 0, c.y);
  const want = sf != null ? sf : (c.face ?? 0);
  let d = want - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * Math.min(1, dt * 12);
  const swing = c.moving ? Math.sin(c.walk * 11) * .65 : 0;
  u.legs[0].rotation.x = sit ? -1.45 : swing; u.legs[1].rotation.x = sit ? -1.45 : -swing;
  const fpA = mode === 'fp' && c.fpAngry;
  if (fpA) { const k = c.fpSeed; u.arms[0].rotation.x = -1.6 + Math.sin(T * 7 + k) * .7; u.arms[1].rotation.x = -.6 + Math.sin(T * 5 + k * 2) * .6; u.arms[0].rotation.z = -.4; u.arms[1].rotation.z = .3; }
  else if (c.carry && c.carry.length) { u.arms[0].rotation.x = u.arms[1].rotation.x = -1.25; u.arms[0].rotation.z = -.1; u.arms[1].rotation.z = .1; }
  else if (c.working) { u.arms[0].rotation.x = -1.0 + Math.sin(T * 8) * .25; u.arms[1].rotation.x = -1.0 + Math.cos(T * 8) * .25; }
  else if (c.state === 'eat') { u.arms[0].rotation.x = -1.1 + Math.max(0, Math.sin(T * 5)) * .5; u.arms[1].rotation.x = -.9; u.arms[0].rotation.z = .08; u.arms[1].rotation.z = -.08; }
  else if (sit) { u.arms[0].rotation.x = u.arms[1].rotation.x = -1.05; u.arms[0].rotation.z = .1; u.arms[1].rotation.z = -.1; }
  else { u.arms[0].rotation.x = -swing * .8; u.arms[1].rotation.x = swing * .8; u.arms[0].rotation.z = -.1; u.arms[1].rotation.z = .1; }
  u.body.position.y = c.moving ? Math.abs(Math.cos(c.walk * 11)) * .03 : fpA ? Math.max(0, Math.sin(T * 6 + c.fpSeed)) * .06 : 0;
  u.head.rotation.z = c.angry || fpA ? Math.sin(T * 14 + (c.fpSeed || 0)) * .18 : 0;
  const mad = c.angry || fpA || c.rush || (c.kind === 'customer' && c.pat / c.max < .3);
  if (u.mad !== mad) { u.mad = mad; u.setMad(mad); }
  const ck = (c.carry || []).join(',');
  if (ck !== u.ck) { u.ck = ck; u.carry.clear(); let y = 0; (c.carry || []).forEach(t => { const it = itemClone(t); it.position.y = y; u.carry.add(it); y += Mod.ITEM_H[t]; }); }
  if (mode === 'fp') return;
  if (c.kind === 'idlecook') ov('zz' + c.x, 'zz', 'z Z', c.x + .2, 1.75, c.y);
  if (c.kind === 'customer') bubble(c);
}
function bubble(c) {
  const key = 'b' + (c.id || (c.id = Math.random().toString(36).slice(2)));
  if (c.angry) { ov(key, 'emo mad', '<span>😡</span>', c.x, 2.05, c.y); return; }
  if (c.state === 'eat') { ov(key, 'emo', '<span>😋</span>', c.x, 1.95, c.y); return; }
  const front = c.state === 'queue' && queue[0] === c && c.arrived;
  const pct = Math.max(0, c.pat / c.max), col = pct > .5 ? '#3fbf4a' : pct > .25 ? '#ffb020' : '#e5392b';
  if (c.state === 'queue' && !front) { if (c.rush) { ov(key, 'rushb solo', '<span>😤</span>Nervos', c.x, 1.95, c.y); return; } if (pct < .5) ov(key, 'pring solo', '', c.x, 1.75, c.y, null, e => { e.style.setProperty('--p', pct); e.style.setProperty('--c', col); }); return; }
  if (!(front || c.state === 'waitFood')) return;
  const cta = front && !R.own.cashier;
  const html = `${cta ? '<span class="cta">IA COMANDA</span>' : ''}${c.rush ? '<span class="rushb"><span>😤</span>Nervos · ×1,5</span>' : ''}<div class="ob"><i class="pring"></i>${c.order.map((t, i) => `<img src="${ICON[t]}" class="${c.got[i] ? 'got' : ''}" alt="">`).join('')}</div>`;
  ov(key, 'obw' + (cta ? ' hascta' : '') + (c.rush ? ' rush' : ''), html, c.x, c.state === 'waitFood' ? 1.82 : 1.8, c.y, front && !cta ? null : () => { if (cta) { if (queue[0] === c && c.arrived) takeOrder(true); } else serveTap(c); }, e => { const r = e.querySelector('.pring'); r.style.setProperty('--p', pct); r.style.setProperty('--c', col); },
    front ? (cta ? `Ia comanda${c.rush ? ' clientului nervos' : ''}: ` : 'La casă: ') + orderTxt(c) : `Du mâncarea ${c.rush ? 'clientului nervos' : 'clientului'} de la masa ${c.table.tb.i + 1}: ${orderTxt(c)}`);
}
const orderTxt = c => c.order.filter((t, i) => !c.got[i]).map(t => PROD[t].n).join(', ');
const slotTex = (ok) => canvasTex(256, 256, (c) => { c.fillStyle = ok ? 'rgba(98,209,61,.32)' : 'rgba(39,22,10,.12)'; c.beginPath(); c.roundRect(8, 8, 240, 240, 26); c.fill(); c.setLineDash([22, 16]); c.lineWidth = 10; c.strokeStyle = ok ? '#2e8a1a' : '#8d7f6a'; c.stroke(); });
const SLOT_OK = new THREE.MeshBasicMaterial({ map: slotTex(true), transparent: true, depthWrite: false, toneMapped: false }), SLOT_NO = new THREE.MeshBasicMaterial({ map: slotTex(false), transparent: true, depthWrite: false, toneMapped: false });
const slots = ['grill', 'fryer', 'table'].map(id => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), SLOT_OK); m.rotation.x = -Math.PI / 2; m.position.y = .02; m.renderOrder = 2; scene.add(m); return { id, m }; });
function syncSlots() {
  slots.forEach(sl => {
    const n = R.own[sl.id], it = SHOP.find(s => s.id === sl.id), arr = sl.id === 'grill' ? GRILLS : sl.id === 'fryer' ? FRYERS : TABLES;
    if (n >= arr.length || mode !== 'play') { sl.m.visible = false; return; }
    const p = arr[n], c = shopCost(it, n), ok = S.money >= c, tb = sl.id === 'table', w = tb ? 2.25 : 1.3, d = tb ? 1.5 : 1.2, cz = p.y + (tb ? 0 : .55), cx = tb ? p.x : p.x + w / 2 - .05;
    sl.m.visible = true; sl.m.material = ok ? SLOT_OK : SLOT_NO; sl.m.scale.set(w, d, 1); sl.m.position.set(cx, .02, cz);
    const lbl = sl.id === 'grill' ? 'Plită' : sl.id === 'fryer' ? 'Friteuză' : 'Masă';
    ov('slot' + sl.id, 'slot' + (ok ? ' ok' : ''), `<b>${lbl}</b><span><span class="bills sm"><i></i><i></i></span>${fmt(c)}</span>`, tb ? p.x : p.x + w / 2, .3, cz, () => buy(sl.id), null, `Cumpără ${lbl.toLowerCase()} nouă, ${fmt(c)}${ok ? '' : ', nu ai destui bani'}`);
  });
}
function fly(type, a, b, done) { const o = itemClone(type); scene.add(o); flies.push({ obj: o, a, b, t: 0, d: .5, done }); }
function syncFlies() { flies.forEach(f => { const t = Math.min(1, f.t / f.d), e = t * t * (3 - 2 * t); f.obj.position.lerpVectors(f.a, f.b, e); f.obj.position.y += Math.sin(t * Math.PI) * .9; f.obj.rotation.y = t * 6; }); }
const puffs = [];
// ---------- vremea: ninsoare, viscol, ploaie, ceață (doar în afara restaurantului) ----------
const WX = { kind: '', snowG: null };
const SKY0 = new THREE.Color('#8fd6ff'), FOG0 = { c: new THREE.Color('#bfe8ff'), n: 55, f: 120 };
const WXSET = { snow: ['#c4dcec', 40, 110], blizzard: ['#cfd8e0', 10, 46], rain: ['#9fb4c4', 28, 95], fog: ['#d6dcdf', 6, 30] };
// fulgii și picăturile se desenează într-un strat 2D peste joc (ușor pentru telefon)
const WXC = $('wx'), WXX = WXC.getContext('2d'); let WXP = [];
function setWeather(kind) {
  if (WX.kind === kind) return; WX.kind = kind;
  const st = WXSET[kind];
  scene.background.copy(st ? new THREE.Color(st[0]) : SKY0); scene.fog.color.copy(st ? new THREE.Color(st[0]) : FOG0.c); scene.fog.near = st ? st[1] : FOG0.n; scene.fog.far = st ? st[2] : FOG0.f;
  if (!WX.snowG) { WX.snowG = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: '#f4f8fb', roughness: .95, transparent: true, opacity: .85 })); WX.snowG.rotation.x = -Math.PI / 2; WX.snowG.position.y = -.295; WX.snowG.receiveShadow = true; scene.add(WX.snowG); }
  WX.snowG.visible = kind === 'snow' || kind === 'blizzard'; WX.snowG.material.opacity = kind === 'blizzard' ? .95 : .75;
  const n = kind === 'blizzard' ? 260 : kind === 'snow' ? 110 : kind === 'rain' ? 140 : 0;
  WXP = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: .4 + Math.random() * .6 }));
  WXC.hidden = !n; if (!n) WXX.clearRect(0, 0, WXC.width, WXC.height);
}
function tickWeather(dt) {
  const e = EV(); setWeather(e && e.fx ? e.fx : '');
  if (!WXP.length) return;
  const w = WXC.clientWidth, h = WXC.clientHeight; if (WXC.width !== w || WXC.height !== h) { WXC.width = w; WXC.height = h; }
  const k = WX.kind, rain = k === 'rain', bl = k === 'blizzard', fall = rain ? 1.6 : bl ? .55 : .12, wind = bl ? .45 : rain ? .08 : .02;
  WXX.clearRect(0, 0, w, h);
  WXX.fillStyle = 'rgba(255,255,255,.9)'; WXX.strokeStyle = 'rgba(190,215,240,.75)'; WXX.lineWidth = 1.4;
  WXX.beginPath();
  for (const p of WXP) {
    p.y += fall * dt * p.z; p.x += (wind + (rain ? 0 : Math.sin(T * 1.3 + p.z * 9) * .02)) * dt * p.z;
    if (p.y > 1.02) { p.y = -.02; p.x = Math.random(); } if (p.x > 1.02) p.x = -.02;
    const x = p.x * w, y = p.y * h;
    if (rain) { WXX.moveTo(x, y); WXX.lineTo(x - 3 * p.z, y + 16 * p.z); }
    else { const r = (bl ? 2.4 : 2.2) * p.z; WXX.moveTo(x + r, y); WXX.arc(x, y, r, 0, 6.283); }
  }
  rain ? WXX.stroke() : WXX.fill();
}
function puff(x, z) { for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(smokeMat.clone()); s.position.set(x + rnd(-.5, .5), .3, z + rnd(-.5, .5)); s.userData.v = new THREE.Vector3(rnd(-.5, .5), rnd(.8, 1.6), rnd(-.5, .5)); s.userData.t = 0; scene.add(s); puffs.push(s); } }
function syncPuffs(dt) { for (let i = puffs.length - 1; i >= 0; i--) { const s = puffs[i]; s.userData.t += dt; s.position.addScaledVector(s.userData.v, dt); s.material.opacity = .8 * (1 - s.userData.t / .8); s.scale.setScalar(.3 + s.userData.t); if (s.userData.t > .8) { scene.remove(s); s.material.dispose(); puffs.splice(i, 1); } } }

// ---------- etichete HTML peste scena 3D ----------
const ovs = new Map(); let used = new Set();
const V3 = new THREE.Vector3();
let kbd = false; // ultima acțiune a fost de la tastatură
addEventListener('keydown', () => { kbd = true; lastIn = performance.now(); }, true);
['pointerdown', 'pointermove', 'wheel', 'touchstart'].forEach(n => addEventListener(n, () => { if (n !== 'wheel' && n !== 'pointermove') kbd = false; lastIn = performance.now(); }, { capture: true, passive: true }));
const kfocus = id => { if (kbd) try { $(id).focus({ preventScroll: true }); } catch (e) {} };
function ov(key, cls, html, x, y, z, onTap, upd, label) {
  let e = ovs.get(key);
  if (!e) { e = document.createElement('div'); OV.appendChild(e); ovs.set(key, e); const go = ev => { ev.stopPropagation(); if (mode === 'play' && e._fn) { Audio.unlock(); e._fn(); } }; e.addEventListener('click', go); e.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && !paused) { ev.preventDefault(); go(ev); } }); }
  if (e._c !== cls) { e._c = cls; e.className = 'o ' + cls; }
  if (e._h !== html) { e._h = html; e.innerHTML = html; }
  e._fn = onTap;
  if (e._b !== !!onTap) { // cele care se ating sunt butoane și pentru tastatură / cititor de ecran; restul sunt doar decor
    e._b = !!onTap; e.style.pointerEvents = onTap ? 'auto' : 'none';
    if (onTap) { e.setAttribute('role', 'button'); e.tabIndex = 0; e.removeAttribute('aria-hidden'); } else { e.removeAttribute('role'); e.removeAttribute('tabindex'); e.setAttribute('aria-hidden', 'true'); }
  }
  if (onTap && e._l !== label) { e._l = label; e.setAttribute('aria-label', label || ''); }
  V3.set(x, y, z).project(camera);
  e.style.display = V3.z > 1 ? 'none' : '';
  e.style.transform = `translate(${((V3.x + 1) / 2 * sw).toFixed(1)}px,${((1 - V3.y) / 2 * sh).toFixed(1)}px)`;
  e.style.zIndex = Math.round((1 - V3.z) * 100000);
  if (upd) upd(e);
  used.add(key);
}
function ovEnd() {
  let lost = false;
  ovs.forEach((e, k) => { if (!used.has(k)) { if (e === document.activeElement) lost = true; e.remove(); ovs.delete(k); } }); used = new Set();
  if (lost && kbd) { const n = OV.querySelector('.hascta') || OV.querySelector('[role=button]'); if (n) n.focus({ preventScroll: true }); } // focusul trece la următorul lucru de făcut
}
// anunțuri politicoase pentru cititorul de ecran: doar evenimentele importante, cel mult unul la 3,5 s, fără repetări
let sayQ = '', sayLast = '', sayAt = -1e9, sayTimer = 0;
function say(t) {
  t = String(t).replace(/[^\p{L}\p{N}\p{P}\p{Zs}+−%=]/gu, '').trim(); const now = performance.now();
  if (!t || (t === sayLast && now - sayAt < 15000)) return;
  sayQ = t; if (sayTimer) return;
  sayTimer = setTimeout(() => { sayTimer = 0; sayLast = sayQ; sayAt = performance.now(); $('say').textContent = sayQ; }, Math.max(50, 3500 - (now - sayAt)));
}
function floatText(x, y, z, text, col) { V3.set(x, y, z).project(camera); floatAt((V3.x + 1) / 2 * sw, (1 - V3.y) / 2 * sh, text, col); }
function floatScreen(text, col) { say(text); floatAt(sw / 2, sh * .32, text, col); }
function floatAt(x, y, text, col) { const e = document.createElement('div'); e.className = 'flt'; e.textContent = text; e.style.color = col; e.style.left = x + 'px'; e.style.top = y + 'px'; OV.appendChild(e); setTimeout(() => e.remove(), 1100); }

// ---------- randări de iconițe și Mo ----------
const ICON = {}, MOIMG = {}, SHOPIMG = {};
function bake() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05;
  const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture;
  const shot = (obj, w, h, camPos, look, fov = 30) => {
    r.setSize(w, h, false);
    const sc = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = .7; sc.add(new THREE.HemisphereLight('#ffffff', '#b8a27a', .9));
    const l = new THREE.DirectionalLight('#fff4e0', 2.6); l.position.set(3, 6, 5); sc.add(l);
    const rim = new THREE.DirectionalLight('#ffe2a0', 1.6); rim.position.set(-4, 3, -3); sc.add(rim);
    sc.add(obj);
    const c = new THREE.PerspectiveCamera(fov, w / h, .05, 50); c.position.copy(camPos); c.lookAt(look);
    r.setClearColor(0, 0); r.clear(); r.render(sc, c);
    return r.domElement.toDataURL('image/png');
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  ICON.burger = shot(Mod.burger(), 96, 96, V(0, .42, .5), V(0, .09, 0));
  ICON.cartofi = shot(Mod.fries(), 96, 96, V(0, .5, .62), V(0, .14, 0));
  ICON.mozza = shot(Mod.mozza(), 96, 96, V(0, .4, .45), V(0, .06, 0));
  ['talk', 'point', 'happy', 'facepalm'].forEach(p => { MOIMG[p] = 'mo/' + p + '.webp'; });
  const st = t => { const o = t === 'grill' ? Mod.grill() : Mod.fryer(); o.g.position.set(-.62, 0, -.55); const g = new THREE.Group(); g.add(o.g); if (t === 'grill') o.u.patties.forEach(p => p.material = PAT[2]); return g; };
  SHOPIMG.grill = shot(st('grill'), 128, 128, V(1.6, 1.9, 2.2), V(0, .45, 0));
  SHOPIMG.fryer = shot(st('fryer'), 128, 128, V(1.6, 1.9, 2.2), V(0, .45, 0));
  const pp = (k, carry) => { const p = Mod.person(k, { shirt: k === 'waiter' ? '#ffc72c' : k === 'cashier' ? '#da291c' : '#4a6fd1', hair: '#2a1a10', skin: '#e0ac82', pants: '#2f4f8f', style: 'short', shoes: '#2b2b2b' }); if (carry) { p.userData.u.carry.add(Mod.burger()); p.userData.u.arms.forEach(a => a.rotation.x = -1.25); } return shot(p, 128, 128, V(.75, 1.2, 2.2), V(0, .72, 0)); };
  SHOPIMG.cook = pp('cook'); SHOPIMG.cashier = pp('cashier'); SHOPIMG.waiter = pp('waiter', true);
  SHOPIMG.cookSpd = SHOPIMG.cook; SHOPIMG.waitSpd = SHOPIMG.waiter; SHOPIMG.cashSpd = SHOPIMG.cashier;
  const tb = Mod.table(); tb.rotation.y = Math.PI / 2; const tg = new THREE.Group(); tg.add(tb); const mn = Mod.money(4); mn.position.set(0, .64, 0); tg.add(mn);
  SHOPIMG.table = shot(tg, 128, 128, V(1.5, 2.2, 2.6), V(0, .4, 0));
  const t4 = Mod.table(undefined, true); t4.rotation.y = Math.PI / 2; const tg4 = new THREE.Group(); tg4.add(t4);
  SHOPIMG.table4 = shot(tg4, 128, 128, V(1.7, 2.4, 2.8), V(0, .4, 0));
  SHOPIMG.ads = 'mo/talk.webp';
  r.dispose(); r.forceContextLoss();
}

// ---------- HUD, magazin ----------
let shownMoney = S.money;
const put = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } };
function bump() { $('lvN').textContent = R.lvl; $('lvN').parentNode.setAttribute('aria-label', 'Nivelul ' + R.lvl); $('lvB').style.width = Math.min(100, R.xp / xpNeed() * 100) + '%'; }
function hud() {
  shownMoney += (S.money - shownMoney) * .25; if (Math.abs(S.money - shownMoney) < .5) shownMoney = S.money;
  put($('mon'), fmt(Math.round(shownMoney))); put($('mon2'), fmt(Math.round(shownMoney)));
  $('mon').parentNode.classList.toggle('debt', S.money < 0);
  put($('dayN'), 'Ziua ' + S.day.n + (EV() ? ' ' + evIcon(EV()) : '')); $('dayBar').style.width = Math.min(100, S.day.t / DAY * 100) + '%';
  misTick();
  $('shopB').classList.toggle('can', SHOP.some(it => R.own[it.id] < it.max && (!it.need || R.own[it.need]) && !(it.lim && R.own[it.id] >= it.lim()) && S.money >= shopCost(it, R.own[it.id])));
}
function renderShop() {
  if ($('shop').hidden) return;
  const bill = dayLines(false).pay, cats = [], top = $('shopL').scrollTop;
  let cat = '';
  $('shopL').innerHTML = `<div class="snote${S.money - bill < 0 ? ' warn' : ''}"><b>La sfârșitul zilei plătești ~${fmt(bill)}</b><span>chirie, salarii, curent${R.own.ads ? ', BIGOS TV' : ''} și impozit · păstrează bani pentru ele!</span></div>` + SHOP.filter(it => !it.need || R.own[it.need]).map(it => {
    const n = R.own[it.id], max = n >= it.max, lim = !max && it.lim && n >= it.lim(), c = max ? 0 : shopCost(it, n), ok = S.money >= c && !lim;
    const head = it.cat !== cat ? `<h3 class="scat" id="sc-${cats.push(it.cat) - 1}">${(cat = it.cat)}</h3>` : '';
    const lvl = it.id === 'cashier' ? (n ? 'Angajat' : '') : `${n}/${it.max}`, m = C().mult;
    const daily = it.id === 'cook' ? WAGE.cook : it.id === 'cashier' ? WAGE.cashier : it.id === 'waiter' ? WAGE.waiter : it.id === 'grill' ? 6 : it.id === 'fryer' ? 5 : it.id === 'table' || it.id === 'table4' ? 1.5 : it.id === 'ads' ? 14 : 0;
    const dTxt = daily && !max ? `<em class="dc">${/cook|cashier|waiter/.test(it.id) ? 'Salariu' : it.id === 'ads' ? 'Abonament' : 'Curent'} +${fmt(Math.max(1, Math.round(daily * m)))}/zi</em>` : '';
    const spd = /Spd$/.test(it.id) ? '<span class="bolt"><svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg></span>' : '';
    return head + `<div class="si"><div class="sic"><img alt="" src="${SHOPIMG[it.id] || ''}">${spd}</div><div class="sit"><b>${it.n}</b><span>${it.d}</span>${lvl ? `<em>${lvl}</em>` : ''}${dTxt}</div>
<button class="sbuy${ok ? '' : ' no'}" data-buy="${it.id}" ${max ? 'disabled' : ''}>${max ? 'MAX' : lim ? `<small>${it.limT}</small>` : `<span class="bills sm"><i></i><i></i></span>${fmt(c)}`}</button></div>`;
  }).join('');
  $('shopL').scrollTop = top;
  $('shopT').innerHTML = cats.map((c, i) => `<button data-sc="${i}" aria-pressed="false">${esc(c)}</button>`).join('');
  markShopTab();
}
let shopTabLock = -1, shopTabT = 0;
function markShopTab() {
  if (shopTabLock >= 0 && performance.now() < shopTabT) { $('shopT').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === shopTabLock)); return; }
  shopTabLock = -1;
  const L = $('shopL'), y = L.getBoundingClientRect().top + 8; let on = 0;
  L.querySelectorAll('.scat').forEach((h, i) => { if (h.getBoundingClientRect().top <= y + 4) on = i; });
  if (L.scrollTop + L.clientHeight >= L.scrollHeight - 4) on = L.querySelectorAll('.scat').length - 1;
  $('shopT').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === on));
}
// Shop-ul și editorul stau direct în body, în afara scenei (touch-action:none și user-select:none de pe #stage blocau derularea pe iPhone)
document.body.append($('shop'), $('chef'));
let shopPaused = false;
function openShop() { $('shop').hidden = false; $('shopL').scrollTop = 0; renderShop(); Audio.play('click'); kfocus('shopX'); if (!paused && mode === 'play') { paused = true; shopPaused = true; } }
function closeShop() { $('shop').hidden = true; kfocus('shopB'); if (shopPaused) { shopPaused = false; if (mode === 'play' && $('day').hidden && $('tut').hidden) { paused = false; last = performance.now(); } } }
$('shopB').onclick = openShop;
$('shopX').onclick = closeShop;
$('shop').onclick = e => { const b = e.target.closest('[data-buy]'); if (b) buy(b.dataset.buy); };
$('shopT').onclick = e => { const b = e.target.closest('[data-sc]'); if (!b) return; const h = $('sc-' + b.dataset.sc), L = $('shopL'); shopTabLock = +b.dataset.sc; shopTabT = performance.now() + 900; markShopTab(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); if (h) L.scrollTo({ top: h.offsetTop - L.offsetTop - 6, behavior: 'smooth' }); };
$('shopL').addEventListener('scroll', () => requestAnimationFrame(markShopTab), { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('chef').hidden) CHEFED.close(); else if (!$('mis').hidden) closeMis(); else if (!$('shop').hidden) closeShop(); } });
// bucătarul tău: aspect și nume, salvate local
let CHEF = loadChef();
const CHEF_HAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10.5A4 4 0 0 1 8.6 3a4.5 4.5 0 0 1 6.8 0A4 4 0 0 1 17 10.5V14H7z"/><path d="M7 15.5h10V19a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z"/></svg>';
const CHEFED = createChefEditor($('chef'), c => {
  CHEF = c; $('mChefN').textContent = c.name; Audio.play('buy');
  stations.forEach(s => { if (s.ck && s.ck.main) { drop(s.ck); s.ck.look = chefLook(c); } });
});
let chefPaused = false;
function openChef(after) {
  Audio.unlock(); Audio.play('click');
  if (!paused && mode === 'play') { paused = true; chefPaused = true; }
  CHEFED.open(() => { if (chefPaused) { chefPaused = false; if (mode === 'play' && $('day').hidden && $('tut').hidden && $('shop').hidden) { paused = false; last = performance.now(); } } if (after) after(); });
}
$('mChefN').textContent = CHEF.name;
$('mChef').onclick = () => openChef();
$('mMis').onclick = () => { Audio.unlock(); openMis(); };

// ---------- Mo ----------
let disT = -1e9, disTimer = 0;
function disaster(title, tip) {
  if (mode !== 'play') return;
  const now = performance.now();
  if (now - disT < 5000) { floatScreen(title, '#da291c'); return; }
  disT = now;
  if (navigator.vibrate) try { navigator.vibrate([40, 40, 60]); } catch (e) {}
  Audio.play('disaster');
  moSay('facepalm', title, tip, 3600, true);
}
function moSay(pose, title, text, ms, dis) {
  const el = $('dis');
  el.querySelector('.dfig').innerHTML = `<img alt="Mo" src="${MOIMG[pose]}">`;
  el.querySelector('.dword').hidden = !dis;
  el.querySelector('.dt').textContent = title; el.querySelector('.dp').textContent = text;
  say(title + '. ' + text);
  el.hidden = false; el.classList.remove('out', 'in'); void el.offsetWidth; el.classList.add('in');
  clearTimeout(disTimer); disTimer = setTimeout(hideMo, ms);
}
function hideMo() { const el = $('dis'); el.classList.add('out'); setTimeout(() => { el.hidden = true; el.classList.remove('in', 'out'); }, 260); }
$('dis').onclick = () => { clearTimeout(disTimer); hideMo(); };
const FRAMES = [
  ['talk', 'Salut! Sunt <b>Mo de la BIGOS TV</b>. Bine ai venit în <b>BIGOS Tycoon</b> – începi cu restaurantul din <b>Craiova</b>!'],
  ['point', 'Clienții vin la casă și comandă <b>burgeri, cartofi și Mozza Sticks</b>. Atinge <b>IA COMANDA</b> deasupra clientului de la casă.'],
  ['talk', 'Bucătarii gătesc pe <b>plite</b> și la <b>friteuze</b>. Mâncarea gata se strânge în teancuri. La <b>MAX!</b> bucătăria se oprește.'],
  ['point', 'Clientul se așază la masă. <b>Atinge-l</b> ca să-i duci mâncarea. Când termină, lasă <b>banii pe masă</b> – atinge-i ca să-i strângi.'],
  ['happy', 'Cu banii intri în <b>SHOP</b>: plite, friteuze, bucătari, mese, casier și ospătari. Angajații fac treaba în locul tău!'],
  ['facepalm', 'Dar ai grijă: dacă un client așteaptă prea mult, pleacă flămând, <b>cere banii înapoi</b>… și atunci strig <b>DISASTER!</b>'],
  ['point', 'Ai grijă la <b>cheltuieli</b>! Ingredientele le plătești când gătești, iar la sfârșitul fiecărei <b>zile</b> plătești <b>chiria, salariile, curentul</b> și <b>impozitul</b>. Pe minus, banca îți ia <b>dobândă</b>!'],
  ['happy', 'Strânge bani și din <b>Meniu</b> deschide restaurante BIGOS în <b>toată România</b>. Rotește camera cu două degete. <b>Hai la treabă!</b>']
];
let fi = 0, tutFrom = 'play';
function tutShow(i) {
  fi = i; const [pose, txt] = FRAMES[i], el = $('tut');
  el.querySelector('.tfig').innerHTML = `<img alt="Mo" src="${MOIMG[pose]}">`;
  el.querySelector('.cloud p').innerHTML = txt;
  el.querySelector('.tdots').innerHTML = FRAMES.map((_, k) => `<i${k === i ? ' class="on"' : ''}></i>`).join('');
  $('tNext').textContent = i === FRAMES.length - 1 ? 'Joacă!' : 'Înainte';
  $('tPrev').style.visibility = i ? 'visible' : 'hidden';
  el.classList.remove('cut'); void el.offsetWidth; el.classList.add('cut'); el.dataset.f = i % 3;
}
function tutOpen(from) { tutFrom = from || 'play'; paused = true; $('tut').hidden = false; tutShow(0); }
function tutClose() { $('tut').hidden = true; S.tut = true; save(); if (tutFrom === 'menu') showMenu(); else play(); }
$('tNext').onclick = () => { Audio.play('click'); fi < FRAMES.length - 1 ? tutShow(fi + 1) : tutClose(); };
$('tPrev').onclick = () => { if (fi) tutShow(fi - 1); };
$('tSkip').onclick = tutClose;

// ---------- misiunile zilei (bonus de bani doar în joc, fără puncte BIGOS) ----------
let misT = 0, misPaused = false;
function ensureMis() {
  const d = today();
  if (!S.mis || S.mis.d !== d || !Array.isArray(S.mis.L)) { S.mis = makeMissions(d, R.lvl, C().mult); return true; }
  return false;
}
const misReady = () => (S.mis ? S.mis.L.filter(m => m.p >= m.g && !m.c).length + (S.mis.L.every(m => m.c) && !S.mis.b ? 1 : 0) : 0) + (S.ser && S.ser.ch ? 1 : 0);
function misAdd(id, n) {
  ensureMis();
  const m = S.mis.L.find(x => x.id === id);
  if (!m || m.p >= m.g) return;
  m.p = Math.min(m.g, m.p + n);
  if (m.p >= m.g) {
    Audio.play('levelup', .55);
    if (mode === 'play') floatScreen('Misiune îndeplinită! 🎯', '#2e8a1a');
    misBadge(true);
  }
  if (!$('mis').hidden) renderMis();
}
function misServed(c, tip) {
  misAdd('serve', 1);
  if (tip > 0) misAdd('tips', 1);
  if (c.order.includes('burger') && c.order.includes('cartofi')) misAdd('combo', 1);
  if (c.rush) misAdd('rush', 1);
  const mz = c.order.filter(t => t === 'mozza').length; if (mz) misAdd('mozza', mz);
  if (c.order.length >= 3) misAdd('big', 1);
}
function misBadge(pop) {
  const n = misReady(), b = $('misB'), done = S.mis ? S.mis.L.filter(m => m.c).length : 0;
  b.querySelector('.mbd').textContent = n || '';
  b.classList.toggle('ready', n > 0);
  b.setAttribute('aria-label', n ? `Misiunile zilei, ${n} ${n === 1 ? 'bonus de luat' : 'bonusuri de luat'}` : `Misiunile zilei, ${done} din 3 luate`);
  if (pop && !matchMedia('(prefers-reduced-motion: reduce)').matches) b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 400, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  const mm = $('mMisN'); if (mm) mm.textContent = n ? `${n} de luat!` : `${done}/3`;
  $('mMis') && $('mMis').classList.toggle('can', n > 0);
  // seria în pericol (doar local): semn portocaliu pe buton și în meniu
  const dz = S.mis ? serDanger(S.ser, S.mis.d) : 0;
  b.classList.toggle('risk', dz > 0);
  if (dz && !n) b.setAttribute('aria-label', `Misiunile zilei, seria de ${dz} zile e în pericol, ${done} din 3 luate`);
  const mr = $('mMisR');
  if (mr) {
    mr.hidden = !dz; $('mMis').classList.toggle('risk', dz > 0);
    if (dz) $('mMisRt').textContent = `Seria de ${dz} zile în pericol · încă ${leftToday().replace(/ \d+ min$/, '')}`;
  }
}
function misTick() { const now = performance.now(); if (now - misT < 4000) return; misT = now; if (ensureMis()) { misBadge(); save(); if (!$('mis').hidden) renderMis(); } }
function renderMis() {
  ensureMis();
  const M = S.mis, all = M.L.every(m => m.c), rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('misLeft').textContent = `Misiuni noi peste ${leftToday()}`;
  $('misL').innerHTML = M.L.map((m, i) => {
    const ok = m.p >= m.g, pct = Math.min(1, m.p / m.g);
    const prog = m.g === 1 ? (ok ? 'Gata!' : 'În curs') : `${fmt(m.p)} / ${fmt(m.g)}`;
    const btn = m.c ? `<span class="mtake got"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Luat</span>`
      : ok ? `<button class="mtake" data-mis="${i}"><span class="bills sm"><i></i><i></i></span>+${fmt(m.r)}</button>`
        : `<span class="mtake lock"><span class="bills sm"><i></i><i></i></span>+${fmt(m.r)}</span>`;
    return `<div class="mi${ok ? ' ok' : ''}${m.c ? ' got' : ''}"><span class="mic"><svg viewBox="0 0 24 24">${ICONS[misIcon(m)]}</svg></span><div class="mit"><b>${esc(misTitle(m))}</b><div class="mpr"><span class="mtr"><i style="transform:scaleX(${pct})"></i></span><small>${prog}</small></div></div>${btn}</div>`;
  }).join('') +
    `<div class="mchest${all ? ' open' : ''}${M.b ? ' got' : ''}"><span class="mcic"><svg viewBox="0 0 24 24"><path d="M3 10h18v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 10l1.5-5h15L21 10M10 13h4"/></svg></span><div><b>Bonusul zilei</b><small>${M.b ? 'Luat azi. Revino mâine!' : all ? 'Toate cele 3 misiuni sunt gata!' : `Ia toate cele 3 bonusuri · ${M.L.filter(m => m.c).length}/3`}</small></div>${M.b ? '<span class="mtake got"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Luat</span>' : all ? `<button class="mtake gold" data-mis="b"><span class="bills sm"><i></i><i></i></span>+${fmt(M.bonus)}</button>` : `<span class="mtake lock"><span class="bills sm"><i></i><i></i></span>+${fmt(M.bonus)}</span>`}</div>`;
  $('misL').insertAdjacentHTML('beforeend', serHTML(M));
  if (!rm) $('misL').querySelectorAll('.mtr i').forEach(e => { const t = e.style.transform; e.animate([{ transform: 'scaleX(0)' }, { transform: t }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  misBadge();
}
// seria de zile: 7 buline (ziua de azi cu contur), apoi Cufărul săptămânii
function serHTML(M) {
  const n = serNow(S.ser, M.d), doneToday = !!(S.ser && S.ser.last === M.d), ch = !!(S.ser && S.ser.ch);
  const dots = Array.from({ length: SER_LEN }, (_, i) => {
    const on = i < n, now = !doneToday && i === n && n < SER_LEN, last = i === SER_LEN - 1;
    return `<i class="${on ? 'on' : ''}${now ? ' now' : ''}${last ? ' last' : ''}">${last ? '<svg viewBox="0 0 24 24"><path d="M3 10h18v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 10l1.5-5h15L21 10M10 13h4"/></svg>' : on ? '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : i + 1}</i>`;
  }).join('');
  const risk = !doneToday && serAtRisk(S.ser, M.d), saved = doneToday && S.ser.gs === M.d;
  const msg = ch ? 'Cufărul săptămânii e gata! Ia-ți banii.'
    : doneToday ? (n >= SER_LEN ? 'Săptămână completă! Mâine începe una nouă.' : saved ? `Ziua de grație ți-a salvat seria! Ziua ${n} bifată.` : `Ziua ${n} bifată. Revino mâine pentru ziua ${n + 1}!`)
      : risk ? `Ai sărit ieri – termină misiunile azi și ziua de grație îți păstrează seria (${n} ${n === 1 ? 'zi' : 'zile'})`
        : n ? `Termină misiunile azi ca să nu pierzi seria (${n} ${n === 1 ? 'zi' : 'zile'})`
          : `Ia Bonusul zilei ${SER_LEN} zile la rând pentru Cufărul săptămânii`;
  const btn = ch ? `<button class="mtake gold" data-mis="s"><span class="bills sm"><i></i><i></i></span>+${fmt(S.ser.v)}</button>`
    : `<span class="mtake lock">${n}/${SER_LEN}</span>`;
  const gi = graceIn(S.ser, M.d), gOn = !gi && !saved;
  const gTxt = saved ? 'Ziua de grație folosită azi · revine peste 7 zile'
    : risk ? 'Ziua de grație e gata să-ți salveze seria azi'
      : gi ? `Ziua de grație revine peste ${gi} ${gi === 1 ? 'zi' : 'zile'}`
        : 'Ziua de grație: dacă sari o singură zi, seria nu se pierde (o dată pe săptămână)';
  const grace = `<div class="mgrace${gOn ? ' on' : ''}${risk ? ' risk' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/>${gOn ? '<path d="M8.8 12.2l2.2 2.2 4.3-4.6"/>' : '<path d="M12 8v4.5l2.5 1.5"/>'}</svg><span>${gTxt}</span></div>`;
  return `<div class="mser${ch ? ' open' : ''}${risk ? ' risk' : ''}"><div class="msrh"><div><b>Seria de zile</b><small>${msg}</small></div>${btn}</div><div class="msd" aria-label="${n} din ${SER_LEN} zile la rând">${dots}</div>${grace}</div>`;
}
function openMis() {
  ensureMis(); $('mis').hidden = false; renderMis(); Audio.play('click'); kfocus('misX');
  if (!paused && mode === 'play') { paused = true; misPaused = true; }
}
function closeMis() {
  $('mis').hidden = true; if (mode === 'play') kfocus('misB');
  if (misPaused) { misPaused = false; if (mode === 'play' && $('day').hidden && $('tut').hidden && $('shop').hidden) { paused = false; last = performance.now(); } }
  if (mode === 'menu') showMenu();
}
function claimMis(k) {
  const M = S.mis; let r = 0;
  if (k === 's') { if (!S.ser || !S.ser.ch) return; r = S.ser.v || 0; S.ser.ch = 0; S.ser.v = 0; }
  else if (k === 'b') {
    if (M.b || !M.L.every(m => m.c)) return; M.b = 1; r = M.bonus;
    S.ser = serStep(S.ser, M.d, M.bonus);
    if (S.ser.ch && S.ser.n === SER_LEN) setTimeout(() => { Audio.play('levelup', .7); floatScreen('Cufărul săptămânii! 🎁', '#da291c'); }, 650);
  }
  else { const m = M.L[+k]; if (!m || m.c || m.p < m.g) return; m.c = 1; r = m.r; }
  S.money += r; Audio.play('buy'); Audio.play('coin', .8);
  floatScreen('+' + fmt(r), '#2e8a1a'); save(); renderMis();
  if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
}
$('misB').onclick = openMis;
$('misX').onclick = closeMis; $('misOk').onclick = closeMis;
$('mis').onclick = e => { const b = e.target.closest('[data-mis]'); if (b) claimMis(b.dataset.mis); else if (e.target === $('mis')) closeMis(); };
document.body.append($('mis'));
ensureMis();

// ---------- meniul principal ----------
function play() {
  mode = 'play'; paused = false; S.started = true; save();
  $('menu').hidden = true; $('cities').hidden = true; $('hud').hidden = false; $('rot').hidden = false;
  yawGoal = .555; pitch = .92; userZoom = 1; tgt.set(4.3, 0, 5.4); fitDist();
  last = performance.now(); Audio.music(true);
}
function showMenu() {
  if (fp) closeFP(true);
  mode = 'menu'; paused = true; save();
  $('menu').hidden = false; $('cities').hidden = true; $('hud').hidden = true; $('rot').hidden = true; $('shop').hidden = true; shopPaused = false;
  const owned = Object.keys(S.rest).length, r = R, c = C();
  $('mCity').textContent = c.name; $('mLvl').textContent = r.lvl; $('mBar').style.width = Math.min(100, r.xp / xpNeed() * 100) + '%';
  $('mMoney').textContent = fmt(S.money); $('mRest').textContent = ro(owned, 'restaurant', 'restaurante');
  $('mServed').textContent = fmt(r.served); $('mRate').textContent = '−' + fmt(allCosts()); $('mDay').textContent = S.day.n;
  $('mCont').hidden = !S.started; $('mCont').textContent = S.started ? 'Continuă jocul' : '';
  $('mStart').hidden = S.started;
  const cheap = CITIES.filter(x => !S.rest[x.id]).map(x => cityCost(x, owned)).sort((a, b) => a - b)[0];
  $('mNewR').classList.toggle('can', cheap !== undefined && S.money >= cheap);
  $('mNewRp').textContent = cheap !== undefined ? (S.money >= cheap ? 'Poți deschide acum!' : `de la ${fmt(cheap)}`) : 'Toată țara e BIGOS!';
  ensureMis(); misBadge(); $('mMis').hidden = !S.started;
  $('mMoImg').src = MOIMG[S.started ? 'happy' : 'talk'];
  $('mSay').innerHTML = S.started ? (S.money >= (cheap || 1e18) ? `Ai strâns destui bani! Deschide un <b>BIGOS nou</b> în alt oraș.` : `Bine ai revenit! Restaurantul din <b>${esc(c.name)}</b> te așteaptă.`) : `Salut! Hai să construim <b>lanțul BIGOS</b>, începând cu <b>Craiova</b>!`;
  Audio.music(true);
}
let cityFilter = 0;
function showCities() {
  $('cities').hidden = false; Audio.play('click');
  const owned = Object.keys(S.rest).length;
  const list = CITIES.filter(c => !cityFilter || (cityFilter === 9 ? S.rest[c.id] : c.tier === cityFilter && !S.rest[c.id])).sort((a, b) => (!!S.rest[b.id] - !!S.rest[a.id]) || (a.tier - b.tier) || a.name.localeCompare(b.name, 'ro'));
  $('cMoney').textContent = fmt(S.money);
  $('cList').innerHTML = list.map(c => {
    const own = S.rest[c.id], cost = cityCost(c, owned), ok = S.money >= cost, cur = c.id === S.cur;
    return `<div class="ci${own ? ' own' : ''}${cur ? ' cur' : ''}"><div class="cpin"><svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg></div>
<div class="cit"><b>${esc(c.name)}</b><span>${esc(countyTxt(c))} · ${c.label} · clienți ×${String(c.mult).replace('.', ',')}</span>${own ? `<em>Nivel ${own.lvl} · ${netRate(own, c.id) >= 0 ? '+' : '−'}${fmt(Math.abs(netRate(own, c.id) * DAY))}/zi când nu ești acolo</em>` : ''}</div>
${own ? `<button class="cbtn go" data-city="${c.id}">${cur ? 'Aici ești' : 'Intră'}</button>` : `<button class="cbtn${ok ? ' buy' : ' no'}" data-buyc="${c.id}"><span class="bills sm"><i></i><i></i></span>${fmt(cost)}</button>`}</div>`;
  }).join('');
}
$('mCont').onclick = () => { Audio.unlock(); Audio.play('click'); play(); };
const startGo = () => S.tut ? play() : tutOpen('play');
$('mStart').onclick = () => { Audio.unlock(); Audio.play('click'); CHEF.saved ? startGo() : openChef(startGo); };
$('mNew').onclick = () => { Audio.unlock(); Audio.play('click'); $('confirm').hidden = false; };
$('cNo').onclick = () => { $('confirm').hidden = true; };
$('cYes').onclick = () => { $('confirm').hidden = true; tables.forEach(t => { t.money = 0; }); const tut = S.tut, mis = S.mis, ser = S.ser; S = fresh(); S.tut = tut; S.mis = mis; S.ser = ser; R = S.rest.craiova; shownMoney = S.money; openRestaurant('craiova'); Audio.play('buy'); S.started = true; save(); const go = () => tut ? play() : tutOpen('play'); CHEF.saved ? go() : openChef(go); };
$('mHow').onclick = () => { Audio.unlock(); Audio.play('click'); tutOpen('menu'); };
$('mNewR').onclick = () => { Audio.unlock(); Audio.play('click'); MAP.open(); };
$('mMine').onclick = () => { Audio.unlock(); Audio.play('click'); MAP.open(S.cur); };
$('cX').onclick = () => { $('cities').hidden = true; };
function markTabs() { document.querySelectorAll('#cTabs button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.f === cityFilter)); }
$('cTabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; cityFilter = +b.dataset.f; markTabs(); showCities(); };
function enterCity(id) { if (id !== S.cur) { openRestaurant(id); Audio.play('whoosh'); } play(); }
function buyCity(id) {
  const c = city(id), cost = cityCost(c, Object.keys(S.rest).length);
  if (S.rest[id]) return false;
  if (S.money < cost) { Audio.play('penalty', .6); floatScreen(`Îți mai trebuie ${fmt(cost - S.money)}`, '#e5392b'); return false; }
  S.money -= cost; S.rest[c.id] = newRest(); Audio.play('levelup'); openRestaurant(c.id); play();
  setTimeout(() => moSay('happy', `BIGOS ${c.name} e deschis!`, `Felicitări! Restaurantul din ${c.name} e al tău. Celelalte restaurante lucrează și fără tine – dotează-le ca să fie pe profit.`, 4200), 400);
  return true;
}
$('cList').onclick = e => {
  const g = e.target.closest('[data-city]'), b = e.target.closest('[data-buyc]');
  if (g) { $('cities').hidden = true; enterCity(g.dataset.city); return; }
  if (b && buyCity(b.dataset.buyc)) $('cities').hidden = true;
};
const MAP = createMap($('map'), {
  fmt, money: () => S.money, sound: n => Audio.play(n),
  info: c => { const own = S.rest[c.id], cost = cityCost(c, Object.keys(S.rest).length); return { own, cur: c.id === S.cur, cost, ok: S.money >= cost, rent: costs(own || newRest(), c.id).rent, net: own ? Math.round(netRate(own, c.id) * DAY) : 0 }; },
  buy: buyCity, enter: enterCity
});
$('mapX').onclick = () => MAP.close();
$('mapList').onclick = () => { MAP.close(); cityFilter = 0; markTabs(); showCities(); };
$('menuB').onclick = () => { Audio.play('click'); showMenu(); };

// ---------- scena din perspectiva casierului (prea mulți clienți) ----------
let fpLast = -1e9, fp = null, composer = null, bokeh = null;
const FP_LINES = [
  'Nu mai e gata odată mâncarea mea?! Ia banii de pe masă!',
  'Stau aici de o veșnicie, frate! Ia banii de pe masă!',
  'Hai, șefu’, că mi se răcește foamea! Ia banii de pe masă!',
  'Am comandat de dimineață, ce faceți acolo?! Ia banii de pe masă!',
  'Zâmbește, Bigos te iubește… dar eu mor de foame! Ia banii de pe masă!',
  'Unde e burgerul meu?! Ia banii de pe masă și mișcă-te!'
];
// efectele de film (AO, bokeh, bloom, umbre 4096) doar pe telefoanele care țin pasul
const hqPR = () => Math.min(2, DPR * 1.3);
function makeComposer() {
  composer = new EffectComposer(renderer);
  composer.setPixelRatio(hqPR()); composer.setSize(sw, sh);
  composer.addPass(new RenderPass(scene, camera));
  try { const ao = new GTAOPass(scene, camera, sw, sh); ao.output = GTAOPass.OUTPUT.Default; ao.blendIntensity = .9; ao.updateGtaoMaterial({ radius: .35, distanceExponent: 1.5, thickness: 1, scale: 1.2 }); composer.addPass(ao); } catch (e) {}
  bokeh = new BokehPass(scene, camera, { focus: 2.2, aperture: .0035, maxblur: .007 }); composer.addPass(bokeh);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(sw, sh), .28, .5, .9));
  const vig = new ShaderPass(VignetteShader); vig.uniforms.offset.value = 1.05; vig.uniforms.darkness.value = 1.25; composer.addPass(vig);
  composer.addPass(new OutputPass());
}
function startFP() {
  if (mode !== 'play') return;
  fpLast = performance.now(); mode = 'fp'; paused = true;
  $('shop').hidden = true; shopPaused = false; hideMo();
  const from = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov };
  const eye = new THREE.Vector3(QX + .62, 1.36, 4.92), look = new THREE.Vector3(QX - .05, 1.0, 7.7);
  const m = new THREE.Matrix4().lookAt(eye, look, new THREE.Vector3(0, 1, 0)), to = { p: eye, q: new THREE.Quaternion().setFromRotationMatrix(m), fov: 52 };
  fp = { t: 0, from, to, lines: [], crowd: null, dur: 7.6, hq: !LOW_END && pLvl === 0 };
  queue.slice(0, 5).forEach((c, i) => { c.fpAngry = true; c.fpSeed = i * 1.7; c.face = Math.PI; });
  const pickL = FP_LINES.slice().sort(() => Math.random() - .5);
  queue.slice(0, 3).forEach((c, i) => fp.lines.push({ c, text: pickL[i], at: 1.3 + i * 1.35 }));
  updateSides(false, true);
  $('fp').hidden = false; $('hud').hidden = true; $('rot').hidden = true; OV.style.visibility = 'hidden';
  Audio.play('whoosh'); Audio.duck(true); fp.crowd = Audio.play('crowd', 1);
  if (!fp.hq) return; // telefon modest: aceeași scenă, desenată simplu
  renderer.setPixelRatio(hqPR()); renderer.setSize(sw, sh, false);
  sun.shadow.mapSize.set(4096, 4096); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  if (!composer) makeComposer(); else { composer.setPixelRatio(hqPR()); composer.setSize(sw, sh); }
}
function endFP() {
  if (!fp) return;
  fp.t = Math.max(fp.t, fp.dur - 1.0); fp.ending = true;
}
function closeFP(silent) {
  queue.forEach(c => c.fpAngry = false);
  $('fp').hidden = true; $('fpL').innerHTML = ''; $('fpC').classList.remove('on'); $('stage').classList.remove('fpblur'); $('hud').hidden = false; $('rot').hidden = false; OV.style.visibility = '';
  if (fp.hq) {
    renderer.setPixelRatio(BASE_PR); renderer.setSize(sw, sh, false);
    sun.shadow.mapSize.set(pLvl >= 2 ? 1024 : 2048, pLvl >= 2 ? 1024 : 2048); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    if (composer) { composer.setPixelRatio(1); composer.setSize(64, 64); } // eliberează texturile mari până la scena următoare
  }
  camera.fov = 30; camera.updateProjectionMatrix(); placeCam(); updateSides();
  if (fp.crowd) fp.crowd.stop(); Audio.duck(false); Audio.play('whoosh', .7);
  fp = null; mode = 'play'; paused = false; last = performance.now();
  if (silent) return;
  moSay('facepalm', 'Coada e prea lungă!', R.own.cashier ? 'Cumpără mese și ospătari, ca să se elibereze casa mai repede.' : 'Angajează un casier din SHOP și cumpără mese noi!', 3600, true);
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function tickFP(dt) {
  fp.t += dt;
  const tin = Math.min(1, fp.t / 1.1), tout = fp.t > fp.dur - 1.0 ? Math.min(1, (fp.t - (fp.dur - 1.0)) / 1.0) : 0;
  if (tout > 0) { placeCam(); const back = { p: camera.position.clone(), q: camera.quaternion.clone() }; const e = ease(tout); camera.position.lerpVectors(fp.to.p, back.p, e); camera.quaternion.slerpQuaternions(fp.to.q, back.q, e); camera.fov = fp.to.fov + (30 - fp.to.fov) * e; }
  else { const e = ease(tin); camera.position.lerpVectors(fp.from.p, fp.to.p, e); camera.quaternion.slerpQuaternions(fp.from.q, fp.to.q, e); camera.fov = fp.from.fov + (fp.to.fov - fp.from.fov) * e; if (tin >= 1) { camera.position.x += Math.sin(T * 1.7) * .012; camera.position.y += Math.sin(T * 2.3) * .008; } }
  camera.updateProjectionMatrix();
  T += dt;
  if (fp.hq && bokeh && queue[0]) bokeh.uniforms.focus.value = camera.position.distanceTo(new THREE.Vector3(queue[0].x, 1.1, queue[0].y));
  // replicile clienților, ca nori de vorbit
  const cOn = fp.t > .9 && tout < .25;
  if (cOn !== fp.cOn) { fp.cOn = cOn; $('fpC').classList.toggle('on', cOn); $('stage').classList.toggle('fpblur', cOn); }
  fp.lines.forEach((l, i) => {
    const show = fp.t >= l.at && tout < .3;
    if (show && !l.el) { l.el = document.createElement('div'); l.el.className = 'fpq'; l.el.innerHTML = `<p>${esc(l.text).replace(/Ia banii de pe masă/, '<b>IA BANII DE PE MASĂ</b>')}</p>`; $('fpL').appendChild(l.el); Audio.play('pop', .8, .8 + i * .1); }
    if (!l.el) return;
    l.el.style.display = show ? '' : 'none';
    l.el.style.left = [66, 36, 50][i] + '%'; l.el.style.top = [53, 44, 25][i] + '%';
  });
  if (fp.t >= fp.dur) closeFP();
}
$('fpSkip').onclick = () => endFP();

// ---------- cameră: mutare, zoom, rotire ----------
let sw = 400, sh = 700;
function resize() { const r = stage.getBoundingClientRect(); sw = r.width; sh = r.height; renderer.setSize(sw, sh, false); camera.aspect = sw / sh; camera.updateProjectionMatrix(); if (composer && fp && fp.hq) composer.setSize(sw, sh); fitDist(); }
function fitDist() { const t = Math.tan(THREE.MathUtils.degToRad(15)); dist = Math.max(12, Math.min(60, 3.7 / (t * Math.min(1, camera.aspect)))) * userZoom; if (mode !== 'fp') placeCam(); }
function pan(dx, dy) {
  const k = 2 * dist * Math.tan(THREE.MathUtils.degToRad(15)) / sh;
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  tgt.addScaledVector(right, -dx * k).addScaledVector(fwd, dy * k / Math.sin(pitch));
  tgt.x = Math.max(-1, Math.min(W + 1, tgt.x)); tgt.z = Math.max(0, Math.min(D + 1.5, tgt.z)); placeCam();
}
function rotate(d) { yawGoal = (yawGoal ?? yaw) + d; Audio.play('whoosh', .35); }
$('rotL').onclick = () => rotate(Math.PI / 4); $('rotR').onclick = () => rotate(-Math.PI / 4);
$('rotC').onclick = () => { yawGoal = .555 + Math.round((yaw - .555) / (Math.PI * 2)) * Math.PI * 2; pitch = .92; userZoom = 1; tgt.set(4.3, 0, 5.4); fitDist(); Audio.play('click'); };
const ptrs = new Map(); let drag = null, gest = null, moved = false;
stage.addEventListener('pointerdown', e => {
  Audio.unlock();
  if (e.target !== cv || mode !== 'play') return;
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) { drag = { x: e.clientX, y: e.clientY }; moved = false; }
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; gest = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2, z: userZoom, yaw, pitch }; yawGoal = null; moved = true; }
});
stage.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (gest && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), my = (a.y + b.y) / 2;
    userZoom = Math.max(.5, Math.min(1.7, gest.z * gest.d / Math.max(10, d)));
    let da = ang - gest.a; da = Math.atan2(Math.sin(da), Math.cos(da)); yaw = gest.yaw + da;
    pitch = Math.max(.5, Math.min(1.35, gest.pitch + (my - gest.my) * .004));
    fitDist(); updateSides();
  } else if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!moved && Math.hypot(dx, dy) > 8) moved = true; if (moved) { pan(dx, dy); drag.x = e.clientX; drag.y = e.clientY; } }
});
const up = e => {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
  if (ptrs.size < 2) gest = null;
  if (!ptrs.size) { if (!moved && drag) tap(e.clientX, e.clientY); drag = null; }
  else { const [a] = [...ptrs.values()]; drag = { x: a.x, y: a.y }; }
};
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', e => { if (mode !== 'play') return; e.preventDefault(); if (e.shiftKey) { yaw += e.deltaY * .002; updateSides(); placeCam(); return; } userZoom = Math.max(.5, Math.min(1.7, userZoom * (e.deltaY > 0 ? 1.1 : .9))); fitDist(); }, { passive: false });
const ray = new THREE.Raycaster(), NDC = new THREE.Vector2();
function tap(cx, cy) {
  if (mode !== 'play') return;
  const r = cv.getBoundingClientRect(); NDC.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(NDC, camera);
  const h = ray.intersectObjects(tapables.filter(o => o.parent), true)[0];
  if (!h) return;
  let o = h.object; while (o && !o.userData.tap) o = o.parent;
  if (o) o.userData.tap();
}

// ---------- buclă ----------
// calitate adaptivă: dacă telefonul nu ține pasul, scad rezoluția și umbrele
let pAcc = 0, pN = 0, pLvl = LOW_END ? 1 : 0;
function perf(dt) {
  if (mode !== 'play' || pLvl >= 2) return;
  pAcc += dt; pN++;
  if (pAcc > 4) { const fps = pN / pAcc; pAcc = 0; pN = 0;
    if (fps < 38) { pLvl++; BASE_PR = pLvl === 1 ? Math.min(1.25, DPR) : 1; renderer.setPixelRatio(BASE_PR); renderer.setSize(sw, sh, false);
      if (pLvl === 2) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } } }
}
let last = performance.now(), lastIn = last;
const gone = () => renderer.getContext().isContextLost();
// contextul se poate pierde chiar în timpul desenării: atunci bucla nu trebuie să moară, așteaptă revenirea
function draw(comp, dt) { try { comp ? comp.render(dt) : renderer.render(scene, camera); } catch (e) { if (!gone()) throw e; } }
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (glLost || gone()) { requestAnimationFrame(frame); return; } // fără grafică nu curge nici timpul: nu se plătește nimic
  if (mode === 'play' && !paused && now - lastIn > (R.own.cashier && R.own.waiter ? 240e3 : 120e3)) idlePause();
  if (MAP.isOpen) { requestAnimationFrame(frame); return; } // harta are randarea ei
  if (mode === 'menu') { yaw += dt * .06; placeCam(); updateSides(); T += dt; }
  else if (yawGoal !== null && mode === 'play') { const d = yawGoal - yaw; yaw += d * Math.min(1, dt * 6); if (Math.abs(d) < .002) { yaw = yawGoal; yawGoal = null; } placeCam(); updateSides(); }
  if (!paused) update(dt);
  stations.forEach(s => syncStation(s, dt));
  tbls.forEach(syncTable);
  staff.forEach(c => syncPerson(c, dt));
  cust.forEach(c => syncPerson(c, dt));
  syncSlots(); syncFlies(); syncPuffs(dt); tickWeather(dt);
  if (mode === 'fp') { const hq = fp.hq; tickFP(dt); ovEnd(); draw(hq && fp ? composer : null, dt); }
  else { if (mode === 'menu') OV.style.visibility = 'hidden'; else OV.style.visibility = ''; ovEnd(); draw(null, dt); }
  hud(); Audio.tick(); perf(dt);
  requestAnimationFrame(frame);
}
addEventListener('resize', resize);

// ---------- pauză automată, fundal, pierderea graficii ----------
let glLost = false;
function idlePause() { paused = true; hideMo(); save(); $('idle').hidden = false; say('Jocul e pe pauză. Apasă Continuă.'); kfocus('idleOk'); }
$('idleOk').onclick = () => { Audio.unlock(); Audio.play('click'); $('idle').hidden = true; if (mode === 'play') { paused = false; last = performance.now(); } };
// Cât ai lipsit: același calcul la pornire și la revenirea din fundal. Se plătește doar timpul dintre „ultima dată pe ecran” și acum,
// o singură dată (S.seen se mută la „acum”), de la 1 minut în sus, cel mult 2 ore, la jumătate din câștigul normal.
function creditAway(from) {
  const sec = Math.min(2 * 3600, Math.max(0, (Date.now() - (from || Date.now())) / 1000));
  const sum = sec > 60 ? Math.round(Math.max(0, totalRate(false)) * sec * .5) : 0;
  S.money += sum; save(); return sum;
}
const awayMsg = sum => moSay('happy', `Cât ai lipsit: +${fmt(sum)}`, 'Restaurantele tale BIGOS au lucrat și fără tine (după ce și-au plătit cheltuielile). Banii sunt deja în portofel!', 4500);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { save(); awayAt = Date.now(); Audio.music(false); return; }
  const from = awayAt; awayAt = 0; last = lastIn = performance.now(); Audio.music(true);
  if (!from) return;
  const sum = creditAway(from); if (sum > 0) { if (mode === 'menu' && !$('menu').hidden) $('mMoney').textContent = fmt(S.money); awayMsg(sum); }
});
cv.addEventListener('webglcontextlost', e => {
  e.preventDefault(); if (fp) closeFP(true); glLost = true; save(); Audio.music(false);
  $('glT').textContent = 'Telefonul a oprit grafica jocului ca să elibereze memorie. Progresul tău e salvat.'; $('glOk').textContent = 'Repornește jocul'; $('glx').hidden = false; kfocus('glOk');
  say('Grafica jocului s-a oprit. Progresul e salvat.');
});
cv.addEventListener('webglcontextrestored', () => {
  makeEnv(); composer = null; bokeh = null; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } // ce era doar în memoria video se reface
  glLost = false; last = performance.now(); if (mode === 'play' && !paused) paused = glResume = true;
  $('glT').textContent = 'Gata, grafica a revenit. Continui exact de unde ai rămas.'; $('glOk').textContent = 'Continuă';
});
let glResume = false;
$('glOk').onclick = () => {
  if (glLost) { save(); location.reload(); return; }
  $('glx').hidden = true; if (glResume) { glResume = false; if (mode === 'play') paused = false; } last = lastIn = performance.now(); Audio.unlock(); Audio.music(true);
};
addEventListener('pagehide', save);

// pornire: câștiguri cât ai lipsit, meniul principal
bake();
openRestaurant(S.cur); resize();
const offline = hadSave ? creditAway(seen0) : 0;
$('load').hidden = true;
showMenu();
if (offline > 0) setTimeout(() => awayMsg(offline), 600);
requestAnimationFrame(frame);
if (window.__tyOk) window.__tyOk(); // jocul a pornit: ecranul de încărcare nu mai arată eroarea
window.__tycoon = { renderer, scene, camera, sun, get tapables() { return tapables; }, dayLines, costs, rate, netRate, totalRate, debtMax, get fp() { return fp; }, get composer() { return composer; }, endDay, newDayReset, buyCity, get paused() { return paused; }, set lastIn(v) { lastIn = v; }, fpT(t) { if (fp) fp.t = t; }, get S() { return S; }, get R() { return R; }, get cust() { return cust; }, get queue() { return queue; }, get stations() { return stations; }, get tables() { return tables; }, get mode() { return mode; }, update, takeOrder, buy, disaster, collect, serveTap, pan, rotate, startFP, play, showMenu, openRestaurant, setZoom(z) { userZoom = z; fitDist(); }, setYaw(y) { yaw = y; placeCam(); updateSides(); }, setPitch(p) { pitch = p; placeCam(); updateSides(); }, get tbls() { return tbls; } };
