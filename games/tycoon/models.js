// BIGOS Tycoon – modele 3D proprii (stil tycoon, mai realist): materiale PBR, texturi procedurale cu relief,
// produse, stații, mobilier, personaje și Mo de la BIGOS TV. Fără imagini externe.
import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';
import { bake, once as part, share, uberMat, UMesh, PAL_N } from './merge.js';
export { bake, share, disposeTree, UInst } from './merge.js';

// iOS 15 nu are roundRect pe canvas (a apărut în Safari 16)
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.max(0, Math.min(+(Array.isArray(r) ? r[0] : r) || 0, w / 2, h / 2));
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };
}

const geoC = new Map(), matC = new Map();
export function M(color, o = {}) {
  const k = color + JSON.stringify(o, (key, v) => (v && v.isTexture ? v.uuid : v));
  if (!matC.has(k)) {
    // stil „jucărie” ca în jocurile tycoon: culori vii, mat, fără luciu realist
    const q = Object.assign({}, o); delete q.clearcoat; delete q.clearcoatRoughness; delete q.sheen; delete q.sheenRoughness; delete q.sheenColor; delete q.transmission;
    q.metalness = Math.min(.15, q.metalness || 0); q.roughness = Math.max(.62, q.roughness == null ? .75 : q.roughness);
    const c = new THREE.Color(color); const hsl = {}; c.getHSL(hsl); if (hsl.s > .15) c.setHSL(hsl.h, Math.min(1, hsl.s * 1.12), hsl.l);
    matC.set(k, share(new THREE.MeshStandardMaterial(Object.assign({ color: c }, q))));
  }
  return matC.get(k);
}
const G = (k, f) => { if (!geoC.has(k)) geoC.set(k, share(f())); return geoC.get(k); };
export const rboxG = (w, h, d, r = .04, s = 3) => G(`rb${w},${h},${d},${r},${s}`, () => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)));
export const capG = (r, l, rs = 14) => G(`cp${r},${l},${rs}`, () => new THREE.CapsuleGeometry(r, l, 8, rs));
export const sphG = (r, ws = 22, hs = 16, a = 0, b = Math.PI * 2, c = 0, d = Math.PI) => G(`sp${r},${ws},${hs},${a},${b},${c},${d}`, () => new THREE.SphereGeometry(r, ws, hs, a, b, c, d));
export const cylG = (rt, rb, h, s = 24) => G(`cy${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
export const boxG = (w, h, d) => G(`bx${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const torG = (r, t, a = Math.PI * 2) => G(`to${r},${t},${a}`, () => new THREE.TorusGeometry(r, t, 10, 24, a));

export function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}
export const rbox = (w, h, d, r, col, x, y, z, o) => mesh(rboxG(w, h, d, r), typeof col === 'string' ? M(col, o) : col, x, y, z);

// ---------------- texturi procedurale ----------------
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// hartă de relief (normal map) dintr-o funcție de înălțime desenată pe canvas
function normalFrom(w, h, drawHeight, strength = 2) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); drawHeight(g, w, h);
  const src = g.getImageData(0, 0, w, h).data, out = g.createImageData(w, h), o = out.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y - 1) - H(x, y + 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o[i] = (dx / l * .5 + .5) * 255; o[i + 1] = (dy / l * .5 + .5) * 255; o[i + 2] = (1 / l * .5 + .5) * 255; o[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const R = (a, b) => a + Math.random() * (b - a);
function grainNoise(g, w, h, n, col, a1, a2, sz = 2) { for (let i = 0; i < n; i++) { g.fillStyle = col; g.globalAlpha = R(a1, a2); g.fillRect(Math.random() * w, Math.random() * h, sz, sz); } g.globalAlpha = 1; }
const texC = new Map();
const once = (k, f) => { if (!texC.has(k)) texC.set(k, share(f())); return texC.get(k); };
function rep(t, x, y) { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; }

export const TEX = {
  // parchet curat, luminos (stil jucărie)
  wood(tone = '#e2b07a', rx = 1, ry = 1) {
    tone = '#' + new THREE.Color(tone).offsetHSL(0, .06, .1).getHexString();
    const map = once('woodC' + tone, () => canvasTex(512, 512, (g, w, h) => {
      const plank = 64;
      for (let y = 0; y < h; y += plank) {
        let x = -(Math.floor(Math.random() * 8) * 32);
        while (x < w) { const L = 192 + Math.floor(Math.random() * 3) * 64; g.fillStyle = '#' + new THREE.Color(tone).offsetHSL(0, R(-.02, .02), R(-.035, .035)).getHexString(); g.fillRect(x, y, L, plank); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y + 3, L, 5); g.fillStyle = 'rgba(90,50,20,.35)'; g.fillRect(x, y, 3, plank); x += L; }
        g.fillStyle = 'rgba(90,50,20,.35)'; g.fillRect(0, y, w, 3);
      }
    }));
    return new THREE.MeshStandardMaterial({ map: rep(map, rx, ry), roughness: .7 });
  },
  subway(rx = 1, ry = 1, col = '#ffffff') {
    const map = once('subC' + col, () => canvasTex(512, 512, (g, w, h) => { const bw = 128, bh = 64; g.fillStyle = '#dde3ea'; g.fillRect(0, 0, w, h); for (let r = 0; r < h / bh; r++) for (let k = -1; k < w / bw + 1; k++) { const x = k * bw + (r % 2 ? bw / 2 : 0), y = r * bh; g.fillStyle = col; g.beginPath(); g.roundRect(x + 4, y + 4, bw - 8, bh - 8, 10); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + 12, y + 10, bw - 40, 6); } }));
    return new THREE.MeshStandardMaterial({ map: rep(map, rx, ry), roughness: .65 });
  },
  tiles(rx = 1, ry = 1, c1 = '#f4f6f8', c2 = '#e6eaef') {
    const map = once('tilC' + c1 + c2, () => canvasTex(512, 512, (g, w) => { const t = 128; g.fillStyle = '#c9d0d8'; g.fillRect(0, 0, w, w); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? c1 : c2; g.beginPath(); g.roundRect(x * t + 4, y * t + 4, t - 8, t - 8, 10); g.fill(); } }));
    return new THREE.MeshStandardMaterial({ map: rep(map, rx, ry), roughness: .7 });
  },
  brick(rx = 1, ry = 1, col = '#d9704a') {
    const map = once('brC' + col, () => canvasTex(512, 512, (g, w, h) => { const bw = 128, bh = 48; g.fillStyle = '#f1e4d2'; g.fillRect(0, 0, w, h); for (let r = 0; r < Math.ceil(h / bh); r++) for (let k = -1; k < w / bw + 1; k++) { const x = k * bw + (r % 2 ? bw / 2 : 0), y = r * bh; g.fillStyle = '#' + new THREE.Color(col).offsetHSL(0, 0, R(-.04, .04)).getHexString(); g.beginPath(); g.roundRect(x + 5, y + 5, bw - 10, bh - 10, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 12, y + 9, bw - 30, 5); } }));
    return new THREE.MeshStandardMaterial({ map: rep(map, rx, ry), roughness: .85 });
  },
  steel() { return once('steelC', () => new THREE.MeshStandardMaterial({ color: '#d9dfe6', metalness: .15, roughness: .55 })); },
  asphalt() { return once('asphC', () => new THREE.MeshStandardMaterial({ color: '#6b7380', roughness: .95 })); },
  grass() {
    return once('grassC', () => { const map = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#86d04a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(160,230,90,.35)' : 'rgba(90,170,50,.25)'; g.beginPath(); g.ellipse(R(0, w), R(0, h), R(10, 30), R(6, 16), R(0, 3), 0, 7); g.fill(); } }); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(18, 18); return new THREE.MeshStandardMaterial({ map, roughness: 1 }); });
  },
  pavers() {
    return once('pavC', () => { const map = canvasTex(256, 256, (g, w) => { g.fillStyle = '#c3c8cf'; g.fillRect(0, 0, w, w); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#e4e7eb' : '#d9dde2'; g.beginPath(); g.roundRect(x * 64 + 3, y * 64 + 3, 58, 58, 8); g.fill(); } }); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(8, 1); return new THREE.MeshStandardMaterial({ map, roughness: .9 }); });
  },
  knit() { return null; }
};
const knitMat = (col) => M(col, { roughness: .8 });
const skinMat = col => M(col, { roughness: .65, emissive: col, emissiveIntensity: .14 });
const BLOB = share(canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
// umbra moale de sub obiecte: geometrie și materiale comune (altfel fiecare client lăsa o geometrie în memoria video)
const blobMat = o => once('blob' + o, () => { const m = new THREE.MeshBasicMaterial({ map: BLOB, transparent: true, depthWrite: false, opacity: o }); m.userData.blob = 1; return m; });
export function blob(w, d, o = .6) { const m = new THREE.Mesh(G('blobG', () => new THREE.PlaneGeometry(1, 1)), blobMat(o)); m.scale.set(w, d, 1); m.rotation.x = -Math.PI / 2; m.position.y = .012; m.renderOrder = 1; return m; }

// ---------------- produse ----------------
export const ITEM_H = { burger: .175, cartofi: .22, mozza: .115 };
const BUN = () => M('#d9893a', { roughness: .45, clearcoat: .5, clearcoatRoughness: .4 });
export function burger() { return part('burger', burgerRaw); }
function burgerRaw() {
  const g = new THREE.Group();
  g.add(mesh(cylG(.13, .118, .05, 28), BUN(), 0, .025, 0));
  const pat = mesh(cylG(.148, .146, .05, 28), M('#4a250f', { roughness: .95 }), 0, .074, 0); g.add(pat);
  const ch = mesh(boxG(.25, .01, .25), M('#ffc423', { roughness: .4, clearcoat: .3 }), 0, .104, 0); ch.rotation.y = .5; g.add(ch);
  // salată ondulată
  const lg = G('lett', () => { const geo = new THREE.CylinderGeometry(.158, .158, .012, 36, 1); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); if (Math.hypot(p.getX(i), p.getZ(i)) > .1) p.setY(i, p.getY(i) + Math.sin(a * 9) * .008); } geo.computeVertexNormals(); return geo; });
  g.add(mesh(lg, M('#58b737', { roughness: .55 }), 0, .114, 0));
  [-.06, .055].forEach((x, i) => { const t = mesh(cylG(.06, .06, .012, 18), M('#e0392b', { roughness: .4, clearcoat: .4 }), x, .123, i ? .03 : -.02); g.add(t); });
  const top = mesh(sphG(.14, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), BUN(), 0, .129, 0); top.scale.y = .64; g.add(top);
  const sm = M('#fff2d0', { roughness: .5 });
  for (let i = 0; i < 14; i++) { const a = i * 2.39, r = .025 + (i % 5) * .022; const yy = .129 + Math.sqrt(Math.max(0, .14 * .14 - r * r)) * .64; const s = mesh(sphG(.009, 6, 4), sm, Math.cos(a) * r, yy, Math.sin(a) * r, false); s.scale.set(1, .5, 1.6); s.rotation.y = a; g.add(s); }
  return g;
}
const friesBoxTex = share(canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#da291c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc72c'; g.font = '700 44px Oswald,Impact,sans-serif'; g.textAlign = 'center'; g.fillText('B', w / 2, 82); g.fillRect(0, h - 14, w, 6); }));
export function fries() { return part('fries', friesRaw); }
function friesRaw() {
  const g = new THREE.Group();
  const box = mesh(cylG(.115, .085, .16, 4, 1), new THREE.MeshStandardMaterial({ map: friesBoxTex, roughness: .55 }), 0, .08, 0); box.rotation.y = Math.PI / 4; g.add(box);
  const fm = M('#ffcf45', { roughness: .55 }), fm2 = M('#f0b52c', { roughness: .6 });
  for (let i = 0; i < 11; i++) { const f = mesh(boxG(.024, .17, .024), i % 3 ? fm : fm2, R(-.055, .055), .16 + R(0, .04), R(-.04, .04)); f.rotation.z = R(-.22, .22); f.rotation.x = R(-.18, .18); g.add(f); }
  return g;
}
export function mozza() { return part('mozza', mozzaRaw); }
function mozzaRaw() {
  const g = new THREE.Group();
  g.add(mesh(cylG(.15, .12, .07, 24), M('#7a4a22', { roughness: .95 }), 0, .035, 0));
  g.add(mesh(cylG(.135, .135, .005, 24), M('#f1e6d0', { roughness: .9 }), 0, .07, 0));
  const sm = M('#e8962c', { roughness: .8 }), ch = M('#fff6dc', { roughness: .4 });
  [[-.06, .4], [-.01, -.2], [.05, .9], [.02, 1.45]].forEach(([x, r]) => { const s = mesh(capG(.03, .17, 10), sm, x, .1, 0); s.rotation.z = Math.PI / 2; s.rotation.y = r; g.add(s); const e = mesh(sphG(.022, 10, 8), ch, x + Math.cos(r) * .1, .1, -Math.sin(r) * .1, false); g.add(e); });
  return g;
}
export const ITEM = { burger, cartofi: fries, mozza };

// ---------------- stații ----------------
// base = partea fixă, lipită într-o singură bucată; pal = și suportul pentru teancul de mâncare
export function grill(pal) {
  const g = new THREE.Group(), u = {}; g.add(part('grill' + !!pal, () => grillBase(pal)));
  u.patties = [];
  [[.36, .38], [.86, .42], [.6, .76], [.3, .76]].forEach(([x, z]) => { const p = mesh(cylG(.12, .125, .045, 22), M('#6b3a1c', { roughness: .9 }), x, .85, z); p.castShadow = false; g.add(p); u.patties.push(p); });
  return { g, u };
}
function addPallet(g) { const p = pallet(); p.position.set(1.55, 0, .55); g.add(p); }
function grillBase(pal) {
  const g = new THREE.Group(), ST = TEX.steel();
  if (pal) addPallet(g);
  g.add(rbox(1.25, .78, 1.1, .05, ST, .625, .39, .55));
  g.add(rbox(1.2, .5, .02, .01, M('#b8bec6', { metalness: .8, roughness: .4 }), .625, .38, 1.105));
  [.35, .9].forEach(x => g.add(rbox(.04, .3, .03, .01, M('#2a2b2f', { metalness: .7, roughness: .3 }), x, .4, 1.13)));
  g.add(rbox(1.27, .1, .04, .02, '#da291c', .625, .69, 1.1, { roughness: .35, clearcoat: .5 }));
  g.add(rbox(1.08, .05, .92, .02, '#1d1e21', .625, .8, .55, { roughness: .4, metalness: .6 }));
  for (let i = 0; i < 8; i++) g.add(mesh(boxG(.016, .016, .86), M('#3c3f46', { metalness: .8, roughness: .35 }), .2 + i * .12, .832, .55, false));
  g.add(rbox(1.25, .34, .1, .04, ST, .625, .95, .05));
  for (let i = 0; i < 4; i++) { const k = mesh(cylG(.035, .04, .05, 18), M('#151518', { roughness: .3 }), .22 + i * .27, .63, 1.13); k.rotation.x = Math.PI / 2; g.add(k); }
  const bl = blob(1.6, 1.4, .5); bl.position.set(.625, .012, .6); g.add(bl);
  return g;
}
export function fryer(pal) {
  const g = new THREE.Group(), u = { baskets: [] }; g.add(part('fryer' + !!pal, () => fryerBase(pal)));
  [.33, .92].forEach(x => { const b = part('basket', basket); b.position.set(x, .9, .55); g.add(b); u.baskets.push(b); });
  return { g, u };
}
function basket() {
  const b = new THREE.Group(), wire = new THREE.MeshStandardMaterial({ color: '#c3c8cf', metalness: .9, roughness: .25, wireframe: true });
  b.add(mesh(boxG(.38, .12, .5), wire, 0, 0, 0, false));
  b.add(mesh(boxG(.36, .015, .48), M('#aab0b8', { metalness: .8, roughness: .3 }), 0, -.055, 0, false));
  b.add(mesh(boxG(.34, .03, .46), M('#ffcf45', { roughness: .6 }), 0, -.035, 0, false));
  const h = mesh(cylG(.016, .016, .42, 10), M('#18181b', { roughness: .35 }), 0, .12, .42); h.rotation.x = Math.PI / 2 - .5; b.add(h);
  return b;
}
function fryerBase(pal) {
  const g = new THREE.Group(), ST = TEX.steel();
  if (pal) addPallet(g);
  g.add(rbox(1.25, .82, 1.1, .05, ST, .625, .41, .55));
  g.add(rbox(1.27, .1, .04, .02, '#ffc72c', .625, .71, 1.1, { roughness: .35, clearcoat: .5 }));
  [.32, .93].forEach(x => g.add(rbox(.5, .32, .02, .01, M('#b8bec6', { metalness: .8, roughness: .4 }), x, .38, 1.105)));
  [.33, .92].forEach(x => {
    g.add(rbox(.5, .06, .86, .02, '#24262a', x, .83, .55, { metalness: .6, roughness: .35 }));
    const oil = mesh(boxG(.42, .015, .76), M('#d99a22', { roughness: .08, metalness: .1, clearcoat: 1, emissive: '#4a2c00', emissiveIntensity: .35 }), x, .852, .55, false); g.add(oil);
  });
  g.add(rbox(1.25, .3, .1, .04, ST, .625, .97, .05));
  const bl = blob(1.6, 1.4, .5); bl.position.set(.625, .012, .6); g.add(bl);
  return g;
}
export function pallet() { const g = new THREE.Group(); g.add(rbox(.52, .06, .62, .02, TEX.steel(), 0, .03, 0)); return g; }

// ---------------- mobilier ----------------
let woodTop = null;
// masa e centrată în origine, cu lungimea pe Z; scaunele stau pe laturile lungi (±X), cu spătarul spre exterior.
// four = 4 locuri (câte 2 pe fiecare latură), altfel 2 locuri (câte unul pe latură)
export const SEATS2 = [{ x: -.83, z: 0 }, { x: .83, z: 0 }];
export const SEATS4 = [{ x: -.83, z: -.33 }, { x: -.83, z: .33 }, { x: .83, z: -.33 }, { x: .83, z: .33 }];
export function table(tone, four = false) { return part('table' + !!four, () => tableRaw(tone, four)); }
function tableRaw(tone = '#b9824e', four = false) {
  const g = new THREE.Group(), metal = M('#1d1d20', { metalness: .8, roughness: .35 });
  if (!woodTop) woodTop = share(TEX.wood(tone, .5, .35));
  const L = four ? 1.36 : 1.2;
  (four ? [-.36, .36] : [0]).forEach(z => { g.add(mesh(cylG(.045, .045, .56, 14), metal, 0, .29, z)); g.add(mesh(cylG(.24, .28, .03, 30), metal, 0, .015, z)); });
  g.add(rbox(.84, .07, L, .03, woodTop, 0, .6, 0));
  g.add(mesh(boxG(.86, .025, L + .02), metal, 0, .555, 0));
  const leather = M('#b8261b', { roughness: .42, clearcoat: .35, clearcoatRoughness: .5, sheen: .2 });
  (four ? SEATS4 : SEATS2).forEach(p => {
    const c = new THREE.Group(), out = Math.sign(p.x); c.position.set(p.x, 0, p.z);
    const w = four ? .46 : .5;
    c.add(rbox(.44, .09, w, .05, leather, 0, .43, 0));
    const back = rbox(.08, .5, w, .04, leather, out * .2, .72, 0); back.rotation.z = -out * .08; c.add(back);
    [[-.17, -1], [.17, -1], [-.17, 1], [.17, 1]].forEach(([x, k]) => c.add(mesh(cylG(.018, .018, .4, 8), metal, x, .2, k * (w / 2 - .04))));
    c.add(blob(.6, .6, .3));
    g.add(c);
  });
  const b = blob(2.2, L + .5, .45); g.add(b);
  return g;
}
export function money(n) { return part('money' + n, () => moneyRaw(n)); }
function moneyRaw(n) {
  const g = new THREE.Group(), gm = M('#57c234', { roughness: .65 }), wm = M('#eafbe2', { roughness: .7 }), bm = M('#2f7a1c');
  for (let i = 0; i < n; i++) {
    const col = i % 2, row = Math.floor(i / 2), x = col ? .19 : -.19, rz = R(-.08, .08);
    const s = new THREE.Group(); s.position.set(x, .023 + row * .046, R(-.015, .015)); s.rotation.y = rz;
    s.add(mesh(boxG(.34, .042, .2), gm)); s.add(mesh(boxG(.06, .044, .202), wm, 0, 0, 0, false)); s.add(mesh(boxG(.345, .006, .205), bm, 0, .012, 0, false));
    g.add(s);
  }
  return g;
}
export function plant() {
  const g = new THREE.Group();
  g.add(mesh(cylG(.17, .13, .32, 22), M('#c46b34', { roughness: .8 }), 0, .16, 0));
  g.add(mesh(torG(.17, .02), M('#b05d2b'), 0, .32, 0)); g.children[1].rotation.x = Math.PI / 2;
  g.add(mesh(cylG(.16, .16, .02, 20), M('#3a2618', { roughness: 1 }), 0, .31, 0));
  const lm = M('#3c8f3e', { roughness: .6, side: THREE.DoubleSide }), lm2 = M('#58ad4c', { roughness: .6, side: THREE.DoubleSide });
  const leaf = G('leaf', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.09, .18, 0, .42); s.quadraticCurveTo(-.09, .18, 0, 0); return new THREE.ShapeGeometry(s, 8); });
  for (let i = 0; i < 14; i++) { const l = mesh(leaf, i % 2 ? lm : lm2, 0, .32, 0); l.rotation.set(R(-.9, -.3), i * 2.4, 0); l.rotation.order = 'YXZ'; l.scale.setScalar(R(.8, 1.2)); g.add(l); }
  g.add(blob(.6, .6, .4));
  return g;
}
export function tree() {
  const g = new THREE.Group();
  g.add(mesh(cylG(.1, .14, 1.0, 7), M('#8a5a34', { flatShading: true }), 0, .5, 0));
  const lm = [M('#5cc94a', { flatShading: true }), M('#47b43c', { flatShading: true }), M('#74d957', { flatShading: true })];
  [[0, 1.45, 0, .7], [.38, 1.25, .1, .48], [-.34, 1.3, -.12, .5], [.05, 1.9, -.05, .5]].forEach(([x, y, z, r], i) => g.add(mesh(G('ico' + r, () => new THREE.IcosahedronGeometry(r, 0)), lm[i % 3], x, y, z)));
  g.add(blob(1.6, 1.6, .35));
  return g;
}
// brad low-poly (con verde), pentru pădurea din jurul restaurantului
const PINE = [M('#3fae47', { flatShading: true }), M('#36a03f', { flatShading: true }), M('#4cc055', { flatShading: true })];
export function pine() {
  const g = new THREE.Group(), m = PINE[Math.floor(Math.random() * 3)];
  g.add(mesh(cylG(.09, .12, .5, 6), M('#7b4f2e', { flatShading: true }), 0, .25, 0));
  g.add(mesh(G('pc1', () => new THREE.ConeGeometry(.85, 1.3, 7)), m, 0, 1.05, 0));
  g.add(mesh(G('pc2', () => new THREE.ConeGeometry(.65, 1.1, 7)), m, 0, 1.6, 0));
  g.add(mesh(G('pc3', () => new THREE.ConeGeometry(.42, .85, 7)), m, 0, 2.1, 0));
  return g;
}
export function rock() { const g = new THREE.Group(); g.add(mesh(G('rk', () => new THREE.DodecahedronGeometry(.35, 0)), M('#a9b0b8', { flatShading: true }), 0, .12, 0)); return g; }
export function lamp() {
  const g = new THREE.Group(), m = M('#1d1d20', { metalness: .8, roughness: .35 });
  g.add(mesh(cylG(.05, .07, 2.6, 10), m, 0, 1.3, 0)); g.add(mesh(boxG(.5, .05, .06), m, .22, 2.6, 0));
  g.add(mesh(cylG(.08, .14, .12, 14), m, .45, 2.55, 0)); g.add(mesh(sphG(.07, 12, 10), M('#fff3c4', { emissive: '#ffe7a0', emissiveIntensity: 2 }), .45, 2.49, 0, false));
  return g;
}
export function pendant() {
  const g = new THREE.Group();
  g.add(mesh(cylG(.006, .006, .9, 4), M('#111'), 0, .45, 0, false));
  const sh = mesh(sphG(.2, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), M('#27160a', { metalness: .6, roughness: .35, side: THREE.DoubleSide }), 0, 0, 0, false); g.add(sh);
  g.add(mesh(sphG(.07, 14, 10), M('#fff6d8', { emissive: '#ffd98a', emissiveIntensity: 3 }), 0, -.02, 0, false));
  return g;
}
export function bench() {
  const g = new THREE.Group(), w = TEX.wood('#8a5a32', .3, .2), m = M('#2a2a2e', { metalness: .7, roughness: .4 });
  for (let i = 0; i < 3; i++) g.add(rbox(1.4, .04, .12, .015, w, 0, .42, -.15 + i * .15));
  for (let i = 0; i < 2; i++) { const b = rbox(1.4, .04, .12, .015, w, 0, .62 + i * .14, -.3); b.rotation.x = .2; g.add(b); }
  [-.6, .6].forEach(x => { g.add(mesh(boxG(.05, .42, .45), m, x, .21, -.05)); g.add(mesh(boxG(.05, .5, .05), m, x, .65, -.3)); });
  return g;
}
export function car(col = '#d33a2c') {
  const g = new THREE.Group(), paint = M(col, { metalness: .5, roughness: .25, clearcoat: 1, clearcoatRoughness: .08 }), glass = M('#1d2935', { metalness: .2, roughness: .05, clearcoat: 1 }), tire = M('#151515', { roughness: .8 });
  g.add(rbox(2.0, .45, .92, .14, paint, 0, .42, 0)); g.add(rbox(1.15, .38, .84, .16, paint, -.1, .78, 0));
  g.add(rbox(1.0, .3, .86, .1, glass, -.1, .8, 0));
  [[-.65, .47], [.65, .47], [-.65, -.47], [.65, -.47]].forEach(([x, z]) => { const t = mesh(cylG(.2, .2, .16, 20), tire, x, .2, z); t.rotation.x = Math.PI / 2; g.add(t); const h = mesh(cylG(.1, .1, .17, 12), M('#c8ccd2', { metalness: .9, roughness: .2 }), x, .2, z); h.rotation.x = Math.PI / 2; g.add(h); });
  [-1, 1].forEach(s => { g.add(mesh(boxG(.04, .1, .18), M('#fff8d8', { emissive: '#fff3c0', emissiveIntensity: .8 }), 1.0, .5, s * .3, false)); g.add(mesh(boxG(.04, .08, .16), M('#c0151a', { emissive: '#7a0000', emissiveIntensity: .6 }), -1.0, .52, s * .3, false)); });
  g.add(blob(2.6, 1.4, .55));
  return g;
}

// ---------------- personaje ----------------
export const SHIRTS = ['#3f63c8', '#6f7b88', '#2f8a56', '#2a2c36', '#b24c9f', '#d8702f', '#4b95c0', '#e9e6e0', '#7d3c98', '#c0392b'];
export const HAIRS = ['#2a1a10', '#5a3418', '#121212', '#8b5a2b', '#d6a24a', '#3b2414', '#a0522d'];
export const SKINS = ['#f3c9a5', '#e0ac82', '#c98d63', '#a8714c', '#f6d6bb', '#8d5a3b'];
const pick = a => a[Math.floor(Math.random() * a.length)];
export function look(kind) {
  return { shirt: kind === 'waiter' ? '#ffc72c' : kind === 'cashier' ? '#da291c' : pick(SHIRTS), hair: pick(HAIRS), skin: pick(SKINS), pants: pick(['#2f4f8f', '#3b5ba5', '#22252b', '#4b5563', '#6b5a45']), style: pick(['short', 'short', 'tail', 'bun', 'curly', 'long']), shoes: pick(['#f2f2f2', '#2b2b2b', '#8b5a2b', '#c0392b']) };
}
const EYEW = M('#ffffff', { roughness: .2 }), EYEB = M('#1b1410', { roughness: .62 }), CHEEK = new THREE.MeshStandardMaterial({ color: '#ff8a7a', roughness: 1 });
function eyes(head, r, z, y = 0, sx = .085) {
  const iris = M('#3b2414', { roughness: .15, clearcoat: 1 });
  [-1, 1].forEach(s => {
    const e = new THREE.Group(); e.position.set(s * sx, y, z);
    const w = mesh(sphG(r, 14, 10), EYEW, 0, 0, 0, false); w.scale.z = .5; e.add(w);
    e.add(mesh(sphG(r * .62, 12, 10), iris, 0, 0, r * .32, false));
    e.add(mesh(sphG(r * .2, 8, 6), M('#ffffff', { emissive: '#fff', emissiveIntensity: .8 }), r * .2, r * .25, r * .6, false));
    head.add(e);
  });
}
// Personajele au aceleași forme (după rol și coafură) și alte culori: forma se lipește o dată, culorile vin dintr-o paletă.
// Un personaj = trunchi + 2 picioare + 2 brațe + cap (6 bucăți, nu ~45), mișcate separat ca înainte.
const TL = { skin: '#e0ac82', shirt: '#3f63c8', hair: '#5a3418', pants: '#2f4f8f', shoes: '#8b5a2b' };
const personC = new Map();
function template(kind, style) {
  const key = kind + '|' + style;
  if (!personC.has(key)) {
    const make = mad => {
      const slots = new Map(), p = personRaw(kind, { ...TL, style }, slots), u = p.userData.u;
      u.brows.forEach(b => { b.visible = mad; b.rotation.z = Math.PI / 2 + b.userData.s * -.5; b.position.y = .05; if (!mad) b.parent.remove(b); });
      u.mouth.rotation.z = mad ? 0 : Math.PI; u.mouth.position.y = mad ? -.07 : -.06;
      bake(p, slots); p.traverse(o => { if (o.isMesh) share(o.geometry); });
      const geo = o => o.children.find(c => c.isMesh).geometry;
      return { body: geo(u.body), legs: u.legs.map(geo), arms: u.arms.map(geo), head: geo(u.head) };
    };
    const calm = make(false); calm.mad = make(true).head; personC.set(key, calm);
  }
  return personC.get(key);
}
function palette(L) {
  const p = new Float32Array(PAL_N * 3), sk = skinMat(L.skin), em = sk.emissive.clone().multiplyScalar(sk.emissiveIntensity);
  // obrajii: rozul peste piele, amestecat ca stratul transparent de dinainte
  const S = THREE.SRGBColorSpace, a = sk.color.getRGB({}, S), b = CHEEK.color.getRGB({}, S), ck = new THREE.Color().setRGB(a.r + (b.r - a.r) * .38, a.g + (b.g - a.g) * .38, a.b + (b.b - a.b) * .38, S);
  [sk.color, knitMat(L.shirt).color, M(L.hair, { roughness: .8 }).color, M(L.pants, { roughness: .85 }).color, M(L.shoes || '#2b2b2b', { roughness: .5 }).color, ck, em, em.clone().multiplyScalar(.55)].forEach((c, i) => c.toArray(p, i * 3));
  return p;
}
export function person(kind, L) {
  if (L.custom) { // bucătarul jucătorului: unic, se lipește cu culorile lui (geometria se eliberează cu disposeTree)
    const g = personRaw(kind, L), u = g.userData.u; u.setMad = () => {}; return bake(g);
  }
  const t = template(kind, L.style || 'short'), mat = uberMat(palette(L)), g = new THREE.Group(), u = { legs: [], arms: [] };
  const mk = (geo, x, y, z, par) => { const m = new UMesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  u.body = mk(t.body, 0, 0, 0, g);
  [-1, 1].forEach((s, i) => { u.legs.push(mk(t.legs[i], s * .09, .36, 0, u.body)); });
  [-1, 1].forEach((s, i) => { const a = mk(t.arms[i], s * .215, .77, 0, u.body); a.rotation.z = s * .1; u.arms.push(a); });
  u.head = mk(t.head, 0, 1.1, 0, u.body); u.head.scale.setScalar(1.32);
  u.setMad = mad => { u.head.geometry = mad ? t.mad : t.head; };
  u.carry = new THREE.Group(); u.carry.position.set(0, .74, .3); u.body.add(u.carry);
  g.add(blob(.6, .6, .5));
  g.userData.u = u;
  return g;
}
const live = o => { o.userData.live = 1; return o; };
function personRaw(kind, L, slots) {
  const g = new THREE.Group(), u = { legs: [], arms: [] };
  const chef = kind === 'cook' || kind === 'idlecook';
  const skin = skinMat(L.skin), shirt = knitMat(chef ? '#f6f6f4' : L.shirt), pants = M(L.pants, { roughness: .85 });
  if (slots) { slots.set(skin, [1, 7]); if (!chef) slots.set(shirt, [2, 0]); slots.set(M(L.hair, { roughness: .8 }), [3, 0]); slots.set(pants, [4, 0]); slots.set(M(L.shoes, { roughness: .5 }), [5, 0]); slots.set(CHEEK, [6, 8]); }
  const body = live(new THREE.Group()); g.add(body); u.body = body;
  [-1, 1].forEach(s => {
    const hip = live(new THREE.Group()); hip.position.set(s * .09, .36, 0);
    hip.add(mesh(capG(.075, .2), pants, 0, -.16, 0));
    const shoe = rbox(.13, .08, .23, .04, L.shoes || '#2b2b2b', 0, -.315, .035, { roughness: .5 }); hip.add(shoe);
    hip.add(mesh(boxG(.135, .015, .235), M('#eeeeee'), 0, -.35, .035, false));
    body.add(hip); u.legs.push(hip);
  });
  body.add(mesh(capG(.12, .06), pants, 0, .42, 0));
  const torso = mesh(capG(.17, .22, 16), shirt, 0, .62, 0); torso.scale.set(L.fem ? .9 : 1.05, 1, .78); body.add(torso);
  const collar = mesh(torG(.075, .025), shirt, 0, .84, 0); collar.rotation.x = Math.PI / 2; body.add(collar);
  body.add(mesh(cylG(.055, .06, .08, 12), skin, 0, .87, 0));
  if (chef && !L.custom) { body.add(rbox(.27, .32, .03, .02, L.apron || '#da291c', 0, .54, .14, { roughness: .7 })); for (let i = 0; i < 2; i++) body.add(mesh(sphG(.014, 8, 6), M('#222'), .05, .7 - i * .07, .13, false)); }
  if (chef && L.custom) chefJacket(body, L);
  if (kind === 'cashier') { body.add(rbox(.1, .06, .01, .01, '#ffc72c', .08, .72, .135)); }
  if (kind === 'waiter') { body.add(rbox(.3, .24, .03, .02, '#27160a', 0, .45, .14)); }
  [-1, 1].forEach(s => {
    const sh = live(new THREE.Group()); sh.position.set(s * (L.fem ? .19 : .215), .77, 0);
    sh.add(mesh(capG(.055, .2), shirt, 0, -.13, 0));
    sh.add(mesh(sphG(.058, 12, 10), skin, 0, -.29, 0));
    sh.rotation.z = s * .1; body.add(sh); u.arms.push(sh);
  });
  // cap mare, stil chibi (ca personajele din jocurile tycoon): ochi negri ovali cu luciu, zâmbet mic, obraji roz
  const head = live(new THREE.Group()); head.position.y = 1.1; head.scale.setScalar(1.32); body.add(head); u.head = head;
  const hm = M(L.hair, { roughness: .8 });
  if (L.custom) customHead(head, L, skin, u);
  else {
  const hd = mesh(sphG(.2, 28, 22), skin); hd.scale.set(1, .98, .97); head.add(hd);
  [-1, 1].forEach(s => { const e = mesh(sphG(.04, 10, 8), skin, s * .196, -.01, 0); e.scale.set(.5, 1, .8); head.add(e); });
  [-1, 1].forEach(s => {
    const e = mesh(sphG(.034, 14, 12), EYEB, s * .075, .005, .178, false); e.scale.set(.82, 1.18, .5); head.add(e);
    head.add(mesh(sphG(.011, 8, 6), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 }), s * .075 + .01, .02, .195, false));
  });
  u.brows = [-1, 1].map(s => { const b = mesh(capG(.011, .04, 6), EYEB, s * .08, .06, .182, false); b.rotation.z = Math.PI / 2; b.userData.s = s; b.visible = false; head.add(b); return b; });
  const mouth = mesh(torG(.026, .008, Math.PI), M('#7a2418'), 0, -.06, .19, false); mouth.rotation.z = Math.PI; head.add(mouth); u.mouth = mouth;
  [-1, 1].forEach(s => { const c = mesh(sphG(.032, 10, 8), CHEEK, s * .12, -.04, .165, false); c.scale.z = .3; head.add(c); });
  if (!chef && kind !== 'cashier') {
    const st = L.style || 'short';
    const cap = mesh(sphG(.212, 28, 16, 0, Math.PI * 2, 0, Math.PI * (st === 'long' ? .62 : .5)), hm, 0, .025, -.015); cap.rotation.x = -.38; head.add(cap);
    if (st === 'tail') { head.add(mesh(sphG(.075, 14, 10), hm, 0, .02, -.21)); const t = mesh(capG(.05, .14, 10), hm, 0, -.1, -.23); t.rotation.x = .25; head.add(t); }
    if (st === 'bun') head.add(mesh(sphG(.085, 14, 12), hm, 0, .2, -.09));
    if (st === 'long') { const back = mesh(capG(.15, .2, 14), hm, 0, -.12, -.09); back.scale.z = .55; head.add(back); }
    if (st === 'curly') for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; head.add(mesh(sphG(.06, 8, 6), hm, Math.cos(a) * .16, .1 + (i % 2) * .05, Math.sin(a) * .14 - .03)); }
  }
  if (chef) {
    const hat = new THREE.Group(); hat.position.y = .17;
    hat.add(mesh(cylG(.165, .165, .07, 24), M('#ffffff', { roughness: .85 }), 0, .02, 0));
    hat.add(mesh(cylG(.15, .17, .16, 24), M('#fbfbfb', { roughness: .9 }), 0, .12, 0));
    [[-.08, 0], [.08, 0], [0, .08], [0, -.08], [0, 0]].forEach(([x, z]) => hat.add(mesh(sphG(.1, 14, 10), M('#ffffff', { roughness: .9 }), x, .22, z)));
    head.add(hat);
    const st = L.style || 'short';
    if (st !== 'bald') head.add(mesh(sphG(.205, 20, 10, L.custom ? Math.PI * .5 + .85 : 0, L.custom ? Math.PI * 2 - 1.7 : Math.PI * 2, Math.PI * .35, Math.PI * .2), hm, 0, .0, -.01));
    if (L.custom && st === 'long') { const back = mesh(capG(.15, .16, 14), hm, 0, -.1, -.1); back.scale.z = .55; head.add(back); }
    if (L.custom && st === 'curly') for (let i = 0; i < 14; i++) { const a = Math.PI * .1 + i / 13 * Math.PI * .8; head.add(mesh(sphG(.05, 8, 6), hm, Math.cos(a) * .19, .03 + (i % 2) * .03, -Math.sin(a) * .13)); }
  }
  }
  if (kind === 'cashier') {
    head.add(mesh(sphG(.215, 24, 12, 0, Math.PI * 2, 0, Math.PI * .45), M('#da291c', { roughness: .7 }), 0, .03, 0));
    const brim = rbox(.24, .022, .17, .01, '#b3201a', 0, .085, .23); brim.rotation.x = .18; head.add(brim);
    head.add(mesh(sphG(.205, 20, 10, 0, Math.PI * 2, Math.PI * .4, Math.PI * .15), hm, 0, 0, -.01));
  }
  const carry = live(new THREE.Group()); carry.position.set(0, .74, .3); body.add(carry); u.carry = carry;
  g.add(blob(.6, .6, .5));
  g.userData.u = u;
  return g;
}

// ---------------- bucătarul jucătorului (personalizat): cap mai realist și mai curat ----------------
// păr: culorile foarte închise sunt ridicate puțin, ca să nu iasă pete negre fără volum
function hairMat(col) {
  const c = new THREE.Color(col), h = {}; c.getHSL(h); if (h.l < .14) c.setHSL(h.h, h.s, .14);
  return M('#' + c.getHexString(), { roughness: .62 });
}
function customHead(head, L, skin, u) {
  const fem = !!L.fem, hm = hairMat(L.hair), st = L.style || 'short';
  const sk = new THREE.Group(); sk.scale.set(fem ? .92 : .95, 1.04, .97); head.add(sk);
  sk.add(mesh(sphG(.2, 40, 30), skin));
  // nas
  const nose = mesh(sphG(fem ? .022 : .028, 16, 12), skin, 0, fem ? -.026 : -.022, .193, false); nose.scale.set(.78, 1, .95); sk.add(nose);
  if (!fem) [-1, 1].forEach(s => sk.add(mesh(sphG(.012, 8, 6), skin, s * .017, -.035, .19, false)));
  // urechi (ascunse de părul lung / bob)
  const hideEars = st === 'long' || st === 'bob';
  if (!hideEars) [-1, 1].forEach(s => { const e = mesh(sphG(fem ? .04 : .046, 14, 12), skin, s * .195, -.012, -.005); e.scale.set(.42, 1, .72); sk.add(e);
    if (fem) { const ring = mesh(torG(.014, .0035), M('#e8b923', { metalness: .9, roughness: .25 }), s * .2, -.058, .005, false); ring.rotation.y = Math.PI / 2; sk.add(ring); } }); // cercei aurii
  // ochi: alb, iris, pupilă, luciu; pleoapă de sus din piele
  const irisC = L.eyes || '#5a3a1e';
  [-1, 1].forEach(s => {
    const e = new THREE.Group(); e.position.set(s * .072, .012, .166); e.scale.setScalar(fem ? 1.3 : 1.17); sk.add(e);
    const w = mesh(sphG(.029, 18, 14), M('#fbfaf7', { roughness: .3 }), 0, 0, 0, false); w.scale.set(1.15, .86, .55); e.add(w);
    const ir = mesh(sphG(.0175, 16, 12), M(irisC, { roughness: .35 }), 0, -.001, .012, false); ir.scale.z = .45; e.add(ir);
    const pu = mesh(sphG(.0085, 12, 8), M('#0c0806', { roughness: .3 }), 0, -.001, .0185, false); pu.scale.z = .4; e.add(pu);
    e.add(mesh(sphG(.0045, 8, 6), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 }), .006, .007, .021, false));
    const lid = mesh(sphG(.031, 18, 10, 0, Math.PI * 2, 0, Math.PI * .36), skin, 0, .004, 0, false); lid.scale.set(1.18, .9, .62); lid.rotation.x = .25; e.add(lid);
    const ln = mesh(torG(.031, fem ? .0045 : .003, Math.PI * .9), M('#2a1a12', { roughness: .6 }), 0, .002, .006, false); ln.scale.set(1.12, .78, 1); ln.rotation.z = Math.PI * .05; e.add(ln);
    if (fem) { // gene lungi, curbate spre exterior
      for (let k = 0; k < 3; k++) { const a = .22 + k * .26, l = mesh(capG(.0024, .011 - k * .002, 4), M('#140c08'), s * Math.cos(a) * .035, Math.sin(a) * .023 + .003, .011, false); l.rotation.z = s * (a - Math.PI / 2) * 1.25; e.add(l); }
      const sh = mesh(sphG(.031, 18, 10, 0, Math.PI * 2, 0, Math.PI * .3), M(L.shadow || '#c98a8a', { roughness: .8 }), 0, .007, -.001, false); sh.scale.set(1.2, .92, .64); sh.rotation.x = .25; e.add(sh); // fard discret pe pleoapă
    }
  });
  // sprâncene
  u.brows = [-1, 1].map(s => {
    const b = mesh(capG(fem ? .0055 : .0095, fem ? .046 : .042, 6), hm, s * .074, fem ? .066 : .06, .184, false); b.rotation.z = Math.PI / 2 + s * (fem ? -.26 : -.08); b.userData.s = s; sk.add(b); return b;
  });
  // gură: zâmbet; buze mai colorate la bucătăreasă
  const mouth = mesh(torG(fem ? .026 : .03, fem ? .012 : .0075, Math.PI * .8), M(fem ? '#d64f6a' : '#8a3a2c', { roughness: .4 }), 0, -.075, .188, false); mouth.rotation.z = Math.PI * 1.1; mouth.scale.y = .7; sk.add(mouth); u.mouth = mouth; sk.userData.mouth = mouth;
  if (fem) [-1, 1].forEach(s => { const lip = mesh(capG(.0085, .014, 8), M('#d64f6a', { roughness: .4 }), s * .011, -.063, .191, false); lip.rotation.z = Math.PI / 2 + s * .25; sk.add(lip); }); // buza de sus în formă de inimă
  const chM = M('#ff8a7a', { transparent: true, opacity: fem ? .42 : .18, roughness: 1 });
  [-1, 1].forEach(s => { const c = mesh(sphG(.035, 12, 10), chM, s * .115, -.04, .158, false); c.scale.z = .3; sk.add(c); });
  // păr sub bonetă: volume întregi, netede (elipsoide) – conturul părului e linia unde se întâlnesc cu capul, fără margini tăiate
  const T = Math.PI;
  const ell = (x, y, z, rx, ry, rz, mat = hm) => { const m = mesh(sphG(1, 36, 26), mat, x, y, z); m.scale.set(rx, ry, rz); sk.add(m); return m; };
  if (st !== 'bald') ell(0, .065, -.05, .2, .15, .205); // păr scurt: tâmple deasupra urechilor + ceafă
  if (fem && st !== 'bald') { const fr = ell(.03, .05, .14, .12, .034, .062); fr.rotation.z = .22; } // breton lateral
  if (fem && (st === 'bun' || st === 'tail' || st === 'curly')) [-1, 1].forEach(x => { const w = ell(x * .158, -.01, .085, .03, .08, .035); w.rotation.z = x * -.15; }); // șuvițe lângă obraji
  if (st === 'bob') ell(0, -.02, -.055, .215, .165, .19);
  if (st === 'long') { ell(0, -.02, -.055, .213, .16, .19); ell(0, -.2, -.085, .19, .2, .11); }
  if (st === 'curly') for (let i = 0; i < 16; i++) { const a = T * .1 + i / 15 * T * .8; sk.add(mesh(sphG(.05, 14, 10), hm, Math.cos(a) * .185, .07 - (i % 2) * .04, -Math.sin(a) * .16 - .02)); }
  if (st === 'bun') { const b = mesh(sphG(.085, 18, 14), hm, 0, .04, -.22); sk.add(b); const tie = mesh(torG(.05, .012), M(L.apron || '#da291c'), 0, .03, -.17, false); sk.add(tie); }
  if (st === 'tail') { sk.add(mesh(sphG(.06, 14, 10), hm, 0, .02, -.205)); const t = mesh(capG(.048, .2, 12), hm, 0, -.13, -.24); t.rotation.x = .3; sk.add(t); sk.add(mesh(torG(.045, .012), M(L.apron || '#da291c'), 0, .0, -.21, false)); }
  // bonetă de bucătar așezată pe cap (fără gol între bonetă și frunte)
  const hat = new THREE.Group(); hat.position.y = .095; head.add(hat);
  const W = M('#ffffff', { roughness: .85 });
  const band = mesh(cylG(.198, .202, .085, 40), W, 0, .03, 0); band.scale.set(fem ? .93 : .96, 1, .99); hat.add(band);
  const rim = mesh(torG(.199, .008), M('#ececea'), 0, -.018, 0, false); rim.rotation.x = Math.PI / 2; rim.scale.set(fem ? .93 : .96, .99, 1); hat.add(rim);
  const crown = mesh(cylG(.188, .178, .09, 40), W, 0, .115, 0); hat.add(crown);
  [[-.09, 0], [.09, 0], [0, .09], [0, -.09], [-.065, .065], [.065, -.065], [.065, .065], [-.065, -.065], [0, 0]].forEach(([x, z], i) => { const p = mesh(sphG(i === 8 ? .1 : .085, 20, 14), W, x, .18 + (i === 8 ? .015 : 0), z); p.scale.y = .78; hat.add(p); });
  face(sk, L, hm);
}
function chefJacket(body, L) {
  const W = M('#f4f3ef', { roughness: .8 }), B = M('#2a2a2a', { roughness: .4 });
  // guler tunică
  const col = mesh(cylG(.085, .095, .05, 24), W, 0, .855, 0); body.add(col);
  // eșarfă în culoarea șorțului
  const sc = mesh(torG(.075, .018), M(L.apron || '#da291c', { roughness: .7 }), 0, .84, .01, false); sc.rotation.x = Math.PI / 2 + .25; body.add(sc);
  // nasturi pe două rânduri
  [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) body.add(mesh(sphG(.013, 10, 8), B, s * .055, .79 - i * .065, .128 - i * .004, false)); });
  // șorț legat în talie, cu bretea
  const ap = rbox(L.fem ? .28 : .32, .3, .025, .02, L.apron || '#da291c', 0, .4, .13, { roughness: .75 }); body.add(ap);
  if (L.fem) { const tr = rbox(.285, .028, .03, .012, '#ffffff', 0, .262, .132, { roughness: .8 }); body.add(tr); // tiv alb la șorț
    const bow = new THREE.Group(); bow.position.set(0, .53, -.12); [-1, 1].forEach(s => { const w = mesh(sphG(.04, 12, 8), M(L.apron || '#da291c', { roughness: .75 }), s * .04, 0, 0, false); w.scale.set(1.2, .7, .5); bow.add(w); }); body.add(bow); } // fundă la spate
  const belt = mesh(torG(.16, .012), M(L.apron || '#da291c', { roughness: .75 }), 0, .53, 0, false); belt.rotation.x = Math.PI / 2; belt.scale.set(1.06, .8, 1); body.add(belt);
}

// trăsăturile alese de jucător pentru bucătarul lui: barbă, mustață, ochelari
function face(head, L, hm) {
  const T = Math.PI;
  if (!L.fem && (L.beard === 'short' || L.beard === 'long')) {
    // barbă dintr-un singur volum neted; cea scurtă are culoarea părului amestecată cu pielea (barbă de câteva zile)
    const bc = L.beard === 'short' ? new THREE.Color(L.hair).lerp(new THREE.Color(L.skin), .45) : hm.color;
    const bm = M('#' + bc.getHexString(), { roughness: .8 });
    const b = mesh(sphG(1, 36, 26), bm, 0, -.115, .025); b.scale.set(.182, L.beard === 'long' ? .135 : .105, .178); head.add(b);
    if (L.beard === 'long') { const c = mesh(sphG(1, 28, 20), bm, 0, -.2, .08); c.scale.set(.11, .1, .09); head.add(c); }
    // gura vine în fața bărbii
    if (head.userData.mouth) { head.userData.mouth.position.set(0, -.073, .2); }
  }
  if (!L.fem && (L.must === 'classic' || L.must === 'curl')) {
    [-1, 1].forEach(s => { const m = mesh(capG(.015, .045, 8), hm, s * .03, -.05, .196, false); m.rotation.z = s * (Math.PI / 2 - .3); head.add(m);
      if (L.must === 'curl') { head.add(mesh(sphG(.015, 8, 6), hm, s * .066, -.038, .186, false)); const t2 = mesh(capG(.01, .018, 6), hm, s * .072, -.024, .182, false); head.add(t2); } });
  }
  if (L.glasses && L.glasses !== 'none') {
    const fr = M(L.glasses === 'sun' ? '#111111' : '#27160a', { roughness: .35, metalness: .3 }), z = .205;
    [-1, 1].forEach(s => {
      if (L.glasses === 'square') { [[0, .03, .09, .012], [0, -.03, .09, .012], [.04, 0, .012, .07], [-.04, 0, .012, .07]].forEach(([x, y, w, h]) => head.add(mesh(boxG(w, h, .012), fr, s * .075 + x, .005 + y, z, false))); }
      else { const r = mesh(torG(.042, .008), fr, s * .075, .005, z, false); head.add(r); }
      if (L.glasses === 'sun') { const l = mesh(cylG(.04, .04, .006, 20), M('#1b1f2a', { roughness: .1, metalness: .6 }), s * .075, .005, z - .002, false); l.rotation.x = Math.PI / 2; head.add(l); }
      const arm = mesh(boxG(.008, .008, .17), fr, s * .158, .015, .12, false); arm.rotation.y = s * -.32; head.add(arm);
    });
    head.add(mesh(boxG(.04, .008, .01), fr, 0, .018, z + .002, false));
  }
}

// ---------------- Mo de la BIGOS TV ----------------
function roundRectShape(w, h, r) { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return s; }
export function mo(pose = 'talk') {
  const g = new THREE.Group();
  const SK = skinMat('#c98d63'), SK2 = skinMat('#b07650'), HD = knitMat('#1c1c21'), HD2 = knitMat('#2a2a31'), HAIR = M('#1a110c', { roughness: .85, sheen: .4, sheenColor: '#fff' }), BLK = M('#0d0d0f', { roughness: .25, clearcoat: 1 });
  [-1, 1].forEach(s => { g.add(mesh(capG(.15, .3), M('#232329', { roughness: .85 }), s * .2, .32, 0)); g.add(rbox(.27, .14, .42, .06, '#f4f4f4', s * .2, .07, .06, { roughness: .45 })); g.add(rbox(.28, .04, .43, .02, '#cfcfcf', s * .2, .02, .06)); });
  g.add(rbox(1.02, .9, .66, .28, HD, 0, .88, 0));
  g.add(rbox(1.04, .12, .68, .06, HD2, 0, .48, 0));
  [-1, 1].forEach(s => g.add(rbox(.32, .2, .04, .04, HD2, s * .22, .66, .33)));
  const hood = mesh(new THREE.TorusGeometry(.3, .11, 12, 28), HD2, 0, 1.3, -.06); hood.rotation.x = Math.PI / 2 - .25; hood.scale.set(1.15, 1, 1); g.add(hood);
  g.add(mesh(cylG(.17, .19, .2, 18), SK2, 0, 1.36, 0));
  g.add(mesh(boxG(.03, .78, .02), M('#cfd3d9', { metalness: .9, roughness: .25 }), 0, .86, .335));
  g.add(rbox(.06, .1, .03, .01, M('#dfe3e8', { metalness: .9, roughness: .25 }), 0, 1.08, .35));
  [-1, 1].forEach(s => { const d = mesh(cylG(.012, .012, .32, 6), M('#e9e9ee'), s * .1, 1.08, .34); d.rotation.z = s * .08; g.add(d); g.add(mesh(cylG(.02, .02, .06, 8), M('#b9bdc4', { metalness: .8, roughness: .3 }), s * .112, .9, .34)); });
  const patchT = canvasTex(256, 256, (c) => {
    const gr = c.createRadialGradient(100, 100, 10, 128, 128, 128); gr.addColorStop(0, '#ffd768'); gr.addColorStop(.8, '#e9a72a'); gr.addColorStop(1, '#c98614');
    c.fillStyle = '#c0392b'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = gr; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.fill();
    c.fillStyle = '#c8231b'; c.font = '700 74px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.fillText('BIGOS', 128, 140); c.fillStyle = '#7a2a12'; c.font = '800 24px Nunito,sans-serif'; c.fillText('• BURGERS •', 128, 178);
  });
  g.add(mesh(new THREE.CircleGeometry(.17, 32), new THREE.MeshStandardMaterial({ map: patchT, roughness: .85 }), .27, .98, .333, false));
  const head = new THREE.Group(); head.position.set(0, 1.86, 0); g.add(head);
  const face = mesh(sphG(.52, 40, 30), SK); face.scale.set(1, 1.04, .94); head.add(face);
  [-1, 1].forEach(s => head.add(mesh(sphG(.11, 14, 12), SK, s * .51, -.02, 0)));
  head.add(mesh(sphG(.53, 36, 18, 0, Math.PI * 2, 0, Math.PI * .36), HAIR, 0, .02, -.01));
  head.add(mesh(sphG(.527, 36, 10, 0, Math.PI * 2, Math.PI * .34, Math.PI * .16), M('#3a2a22', { roughness: .95 }), 0, .02, -.01));
  for (let ring = 0; ring < 4; ring++) {
    const phi = (.05 + ring * .095) * Math.PI, n = 5 + ring * 6;
    for (let i = 0; i < n; i++) {
      const th = i / n * Math.PI * 2 + ring * .7, r = .5, x = Math.sin(phi) * Math.cos(th) * r, z = Math.sin(phi) * Math.sin(th) * r * .95, y = Math.cos(phi) * r + .03;
      if (ring >= 3 && z > .22) continue;
      head.add(mesh(sphG(.07 + (i % 3) * .012, 10, 8), HAIR, x, y, z));
    }
  }
  const sad = pose === 'facepalm', happy = pose === 'happy';
  [-1, 1].forEach(s => { const b = mesh(capG(.035, .13, 8), HAIR, s * .19, .2 + (sad ? -.01 : 0), .47); b.rotation.z = Math.PI / 2 + s * (sad ? -.25 : .12); head.add(b); });
  const ring = new THREE.Shape().copy(roundRectShape(.36, .28, .09)); ring.holes.push(new THREE.Path().copy(roundRectShape(.27, .19, .06)));
  const gG = new THREE.ExtrudeGeometry(ring, { depth: .05, bevelEnabled: true, bevelSize: .01, bevelThickness: .01, bevelSegments: 3 });
  [-1, 1].forEach(s => {
    head.add(mesh(gG, BLK, s * .2, .03, .45));
    head.add(mesh(new THREE.PlaneGeometry(.28, .2), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .14, roughness: .02, clearcoat: 1 }), s * .2, .03, .5, false));
    const arm = mesh(boxG(.04, .035, .42), BLK, s * .4, .06, .26); arm.rotation.y = s * .18; head.add(arm);
  });
  head.add(mesh(boxG(.06, .035, .04), BLK, 0, .07, .5));
  if (happy) [-1, 1].forEach(s => head.add(mesh(torG(.05, .016, Math.PI), M('#1b0f08'), s * .2, .0, .47, false)));
  else [-1, 1].forEach(s => {
    const w = mesh(sphG(.07, 16, 12), EYEW, s * .2, .02, .42, false); w.scale.z = .5; head.add(w);
    head.add(mesh(sphG(.045, 14, 12), M('#2a1a10', { roughness: .1, clearcoat: 1 }), s * .2, .02, .45, false));
    head.add(mesh(sphG(.016, 8, 6), M('#ffffff', { emissive: '#ffffff', emissiveIntensity: .8 }), s * .2 + .018, .045, .49, false));
  });
  head.add(mesh(sphG(.075, 16, 12), SK2, 0, -.1, .5));
  if (sad) head.add(mesh(torG(.1, .022, Math.PI), M('#4a1a10'), 0, -.3, .47, false));
  else {
    const r = happy ? .15 : .12;
    const m = mesh(new THREE.CircleGeometry(r, 28, Math.PI, Math.PI), M('#5a1d14'), 0, -.2, .49, false); m.rotation.x = -.15; head.add(m);
    head.add(mesh(boxG(r * 1.7, .035, .01), M('#ffffff', { roughness: .2 }), 0, -.215, .5, false));
    if (happy) head.add(mesh(new THREE.CircleGeometry(.07, 16, Math.PI, Math.PI), M('#e2685a'), 0, -.31, .48, false));
  }
  const goatee = mesh(sphG(.1, 16, 12), HAIR, 0, -.43, .37); goatee.scale.set(.9, .75, .5); head.add(goatee);
  const must = mesh(capG(.02, .16, 6), M('#2a1a12', { transparent: true, opacity: .55 }), 0, -.16, .5, false); must.rotation.z = Math.PI / 2; head.add(must);
  [-1, 1].forEach(s => { const c = mesh(sphG(.07, 10, 8), M('#ff8f80', { transparent: true, opacity: .2 }), s * .3, -.14, .43, false); c.scale.z = .3; head.add(c); });
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  function limb(a, b, r) { const d = b.clone().sub(a), m = mesh(capG(r, Math.max(.01, d.length() - r * .2), 14), HD); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); g.add(m); }
  function arm(S, E, H) { g.add(mesh(sphG(.17, 16, 12), HD, S.x, S.y, S.z)); limb(S, E, .14); limb(E, H, .125); const c = mesh(cylG(.12, .12, .06, 16), HD2); c.position.copy(E.clone().lerp(H, .85)); c.quaternion.setFromUnitVectors(UP, H.clone().sub(E).normalize()); g.add(c); const h = new THREE.Group(); h.position.copy(H); h.add(mesh(sphG(.13, 18, 14), SK)); g.add(h); return h; }
  function micAt(h, dir) {
    const mic = new THREE.Group();
    mic.add(mesh(cylG(.05, .045, .5, 16), M('#1b1b1f', { roughness: .3, clearcoat: .6 }), 0, -.02, 0));
    const cubeT = canvasTex(256, 192, (c, w, hh) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, hh); c.fillStyle = '#fff'; c.font = '700 64px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.fillText('BIGOS TV', w / 2, hh / 2 + 22); });
    const cm = new THREE.MeshPhysicalMaterial({ map: cubeT, roughness: .5, clearcoat: .5 });
    mic.add(mesh(boxG(.26, .19, .26), [cm, cm, M('#151517'), M('#151517'), cm, cm], 0, .3, 0));
    mic.add(mesh(sphG(.17, 20, 16), M('#18181b', { roughness: 1 }), 0, .53, 0));
    mic.quaternion.setFromUnitVectors(UP, dir.normalize()); h.add(mic);
  }
  const finger = (h, dir, len = .16) => { const f = mesh(capG(.045, len, 8), SK); f.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); f.position.copy(dir.clone().normalize().multiplyScalar(.15)); h.add(f); };
  const SR = V(-.55, 1.18, 0), SL = V(.55, 1.18, 0);
  if (pose === 'facepalm') {
    micAt(arm(SR, V(-.64, .8, .14), V(-.5, .52, .32)), V(.2, -1, .5));
    head.rotation.set(.32, 0, .06); head.position.set(0, 1.8, .02);
    const h = arm(SL, V(.62, 1.15, .62), V(.12, 1.74, .66)); h.scale.set(1.35, 1.35, .9);
    [-.09, -.03, .03, .09].forEach((x, i) => { const f = mesh(capG(.042, .17 - Math.abs(i - 1.5) * .02, 8), SK, x, .17, -.01); f.rotation.z = -x * 1.5; h.add(f); });
    const th = mesh(capG(.04, .12, 8), SK, -.13, .04, .02); th.rotation.z = 1.1; h.add(th);
    const drop = mesh(sphG(.07, 14, 12), M('#7cc8ff', { roughness: .05, transparent: true, opacity: .9, clearcoat: 1 }), -.56, .3, .25, false); drop.scale.y = 1.5; head.add(drop);
  } else {
    micAt(arm(SR, V(-.7, .8, .2), V(-.44, .94, .52)), V(.28, 1, -.12));
    if (pose === 'happy') { const h = arm(SL, V(.82, .98, .22), V(.8, 1.4, .36)); h.scale.set(1.1, .95, 1.1); [0, 1, 2, 3].forEach(i => { const f = mesh(capG(.042, .07, 8), SK, .07, .06 - i * .055, .07); f.rotation.z = Math.PI / 2; h.add(f); }); const t = mesh(capG(.05, .15, 8), SK, -.02, .17, .02); t.rotation.z = .15; h.add(t); head.rotation.set(-.06, .1, -.06); }
    else if (pose === 'point') { const h = arm(SL, V(.88, 1.15, .25), V(1.18, 1.32, .45)); finger(h, V(1, .35, .45)); head.rotation.set(0, .22, -.04); }
    else { const h = arm(SL, V(.86, 1.02, .18), V(.88, 1.5, .3)); h.scale.set(1.25, 1.2, .85); [-.075, -.025, .025, .075].forEach((x, i) => { const f = mesh(capG(.036, .15 - Math.abs(i - 1.5) * .025, 8), SK, x * 1.2, .17, 0); f.rotation.z = -x * 2.2; h.add(f); }); const tb = mesh(capG(.036, .1, 8), SK, -.13, .05, .02); tb.rotation.z = 1; h.add(tb); head.rotation.set(0, .08, .04); }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
