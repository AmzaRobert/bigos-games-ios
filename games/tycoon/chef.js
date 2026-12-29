// BIGOS Tycoon – bucătarul tău: aspectul și numele personajului principal (salvate doar pe acest telefon).
import * as THREE from './vendor/three.module.min.js';
import * as Mod from './models.js';

const KEY = 'bigos-tycoon-chef';
export const OPT = {
  gender: [['m', 'Bucătar'], ['f', 'Bucătăreasă']],
  skin: [['#f6d6bb', 'Foarte deschisă'], ['#f3c9a5', 'Deschisă'], ['#e0ac82', 'Medie'], ['#c98d63', 'Măslinie'], ['#a8714c', 'Închisă'], ['#8d5a3b', 'Foarte închisă']],
  hair: [['#e2b65a', 'Blond'], ['#8b5a2b', 'Șaten'], ['#3b2414', 'Brunet'], ['#121212', 'Negru'], ['#b5532a', 'Roșcat'], ['#a3a3a3', 'Grizonat']],
  eyes: [['#5a3a1e', 'Căprui'], ['#8a6430', 'Alune'], ['#3f7a4a', 'Verzi'], ['#3d6fa8', 'Albaștri'], ['#2a1a10', 'Negri']],
  style: [['short', 'Scurt'], ['bob', 'Bob'], ['long', 'Lung'], ['bun', 'Coc'], ['tail', 'Coadă'], ['curly', 'Creț'], ['bald', 'Chel']],
  beard: [['none', 'Fără'], ['short', 'Scurtă'], ['long', 'Lungă']],
  must: [['none', 'Fără'], ['classic', 'Clasică'], ['curl', 'Răsucită']],
  glasses: [['none', 'Fără'], ['round', 'Rotunzi'], ['square', 'Pătrați'], ['sun', 'De soare']],
  apron: [['#da291c', 'Roșu'], ['#27160a', 'Negru'], ['#ffc72c', 'Galben'], ['#2f6fd1', 'Albastru'], ['#2e9e5b', 'Verde']]
};
const DEF = { name: 'Chef BIGOS', gender: 'm', eyes: '#5a3a1e', skin: '#e0ac82', hair: '#3b2414', style: 'short', beard: 'none', must: 'none', glasses: 'none', apron: '#da291c' };
const ok = (k, v) => OPT[k].some(o => o[0] === v);
// coafuri și opțiuni după gen
const STYLES = { m: ['short', 'long', 'curly', 'bald'], f: ['bob', 'long', 'bun', 'tail', 'curly'] };
const ONLY_M = { beard: 1, must: 1 };
const opts = (k, c) => k === 'style' ? OPT.style.filter(o => STYLES[c.gender].includes(o[0])) : OPT[k];
function fix(c) { if (!STYLES[c.gender].includes(c.style)) c.style = c.gender === 'f' ? 'bun' : 'short'; if (c.gender === 'f') { c.beard = 'none'; c.must = 'none'; } return c; }
export function loadChef() {
  let c = {}; try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { }
  const o = { ...DEF }; for (const k in OPT) if (ok(k, c[k])) o[k] = c[k];
  o.name = cleanName(c.name) || DEF.name; o.saved = !!c.name; return fix(o);
}
export const cleanName = n => String(n || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
export function saveChef(c) { try { localStorage.setItem(KEY, JSON.stringify({ ...c, saved: undefined })); } catch (e) { } }
// aspectul pentru Mod.person('cook', ...)
export const chefLook = c => ({ custom: true, fem: c.gender === 'f', eyes: c.eyes, skin: c.skin, hair: c.hair, style: c.style, beard: c.beard, must: c.must, glasses: c.glasses, apron: c.apron, pants: '#22252b', shoes: '#2b2b2b', shirt: '#f6f6f4' });

const LABEL = { gender: 'Personaj', eyes: 'Ochi', skin: 'Piele', hair: 'Culoarea părului', style: 'Coafură', beard: 'Barbă', must: 'Mustață', glasses: 'Ochelari', apron: 'Șorț' };
const SW = { skin: 1, hair: 1, apron: 1, eyes: 1 };

export function createChefEditor(host, onSave) {
  const cv = host.querySelector('canvas'), list = host.querySelector('.chL'), nm = host.querySelector('#chName'), plate = host.querySelector('.chPlate');
  let hold = 2.5, R = null, scene, cam, fig = null, raf = 0, yaw = 0, drag = null, cur = null, last = 0, onClose = null;
  function init() {
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = true;
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(30, 1, .1, 50);
    scene.add(new THREE.HemisphereLight('#fff7e0', '#8a6a3a', 1.6));
    const d = new THREE.DirectionalLight('#ffffff', 2.2); d.position.set(2, 4, 3); d.castShadow = true; d.shadow.mapSize.set(512, 512); scene.add(d);
    const r = new THREE.DirectionalLight('#ffd27a', .8); r.position.set(-3, 2, -2); scene.add(r);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(.9, 40), new THREE.MeshStandardMaterial({ color: '#ffc72c', roughness: .9 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
    cv.addEventListener('pointerdown', e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (drag == null) return; yaw += (e.clientX - drag) * .012; drag = e.clientX; });
    const up = () => { drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  function size() {
    const w = cv.clientWidth || 300, h = cv.clientHeight || 260;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(0, 1.3, 4.3); cam.lookAt(0, 1.04, 0);
  }
  function rebuild() {
    if (fig) { scene.remove(fig); Mod.disposeTree(fig); }
    fig = Mod.person('cook', chefLook(cur)); fig.scale.setScalar(1.25); scene.add(fig);
  }
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    if (drag == null) { hold -= dt; if (hold <= 0) yaw += dt * .45; }
    if (fig) { fig.rotation.y = yaw; const u = fig.userData.u; u.arms[0].rotation.x = -.15 + Math.sin(t / 600) * .12; u.arms[1].rotation.x = -.15 - Math.sin(t / 600) * .12; u.head.rotation.y = Math.sin(t / 1300) * .25; }
    R.render(scene, cam);
  }
  function paint() {
    list.innerHTML = Object.keys(OPT).filter(k => !(ONLY_M[k] && cur.gender === 'f')).map(k => `<div class="chg"><h3>${LABEL[k]}</h3><div class="chopts${SW[k] ? ' sw' : ''}${k === 'gender' ? ' gen' : ''}">${opts(k, cur).map(([v, l]) => {
      const on = cur[k] === v;
      return SW[k] ? `<button data-k="${k}" data-v="${v}" aria-pressed="${on}" aria-label="${LABEL[k]}: ${l}" title="${l}"><i style="background:${v}"></i></button>` : `<button data-k="${k}" data-v="${v}" aria-pressed="${on}">${l}</button>`;
    }).join('')}</div></div>`).join('');
    plate.textContent = cleanName(nm.value) || DEF.name;
  }
  list.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; cur[b.dataset.k] = b.dataset.v; fix(cur); paint(); rebuild(); if (/beard|must|glasses|skin|eyes|gender/.test(b.dataset.k)) { yaw = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; hold = 2.5; } });
  nm.addEventListener('input', () => { plate.textContent = cleanName(nm.value) || DEF.name; });
  host.querySelector('#chRnd').onclick = () => { for (const k in OPT) { const a = opts(k, cur); cur[k] = a[Math.floor(Math.random() * a.length)][0]; if (k === 'gender') cur.style = STYLES[cur.gender][0]; } fix(cur); paint(); rebuild(); };
  host.querySelector('#chOk').onclick = () => { cur.name = cleanName(nm.value) || DEF.name; saveChef(cur); close(); onSave(loadChef()); };
  host.querySelector('#chX').onclick = () => close();
  function open(after) {
    onClose = after || null;
    yaw = 0; hold = 2.5; cur = loadChef(); nm.value = cur.saved ? cur.name : ''; host.hidden = false;
    if (!R) init(); size(); rebuild(); paint(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    host.querySelector('.chS').scrollTop = 0;
  }
  function close() { host.hidden = true; cancelAnimationFrame(raf); if (onClose) { const f = onClose; onClose = null; f(); } }
  addEventListener('resize', () => { if (!host.hidden && R) size(); });
  return { open, close, get isOpen() { return !host.hidden; } };
}
