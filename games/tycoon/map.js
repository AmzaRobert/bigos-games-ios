// Harta 3D a României pentru BIGOS Tycoon: alegi orașul cu o atingere și deschizi acolo un restaurant BIGOS.
// Contururile țărilor: Natural Earth (domeniu public) prin world-atlas (ISC) – vezi map-data.js.
import * as THREE from './vendor/three.module.min.js';
import { GEO } from './map-data.js';
import { CITIES, countyTxt } from './cities.js';

const K = 1.55, LON0 = 25.0, LAT0 = 45.95, CL = Math.cos(46 * Math.PI / 180);
const sxy = ([lon, lat]) => [(lon - LON0) * CL * K, (lat - LAT0) * K];
const TOP = .43; // înălțimea suprafeței României

export function createMap(host, api) {
  const cv = host.querySelector('canvas'), LB = host.querySelector('.mlabels'), SEL = host.querySelector('.msel');
  let R = null, scene, camera, raf = 0, isOpen = false, sel = null, last = 0, T = 0;
  const pins = new Map(), labels = new Map();
  const tgt = new THREE.Vector3(0, 0, .2); let dist = 30, pitch = 1.02, W = 1, H = 1;
  const V = new THREE.Vector3();

  function land(ring, depth, top, side, bev, cast) {
    const sh = new THREE.Shape(ring.map(p => new THREE.Vector2(...sxy(p))));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 1 });
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ color: top, roughness: .85 }), new THREE.MeshStandardMaterial({ color: side, roughness: .8 })]);
    m.castShadow = !!cast; m.receiveShadow = true; return m;
  }
  function init() {
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.05;
    scene = new THREE.Scene(); scene.background = new THREE.Color('#6fc0e8'); scene.fog = new THREE.Fog('#6fc0e8', 34, 70);
    camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
    scene.add(new THREE.HemisphereLight('#ffffff', '#5f7d52', 1.35));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.3); sun.position.set(-5, 14, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7 }); sun.shadow.bias = -.0008; scene.add(sun);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ color: '#4fa8d6', roughness: .3, metalness: .1 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -.04; sea.receiveShadow = true; scene.add(sea);
    ['UA', 'MD', 'HU', 'RS', 'BG'].forEach(k => scene.add(land(GEO[k], .1, '#e6ebcf', '#b7c19a', 0)));
    scene.add(land(GEO.RO, .36, '#ffd24d', '#c98a0c', .07, true));
    // contur maro pe marginea României
    const ln = GEO.RO.map(p => { const [x, y] = sxy(p); return new THREE.Vector3(x, TOP + .004, -y); }); ln.push(ln[0].clone());
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ln), new THREE.LineBasicMaterial({ color: '#8a5a12' })));
    const logo = new THREE.TextureLoader().load('../../assets/logo.png'); logo.colorSpace = THREE.SRGBColorSpace;
    CITIES.forEach(c => {
      const [x, y] = sxy(c.ll), g = new THREE.Group(); g.position.set(x, TOP, -y);
      const r = .085 + c.tier * .022, h = .34 + c.tier * .06;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, h, 8), new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: .5 })); stem.position.y = h / 2; stem.castShadow = true; g.add(stem);
      const head = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 16), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .35, clearcoat: 1 })); head.position.y = h + r * .8; head.castShadow = true; g.add(head);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(r * .9, 24), new THREE.MeshBasicMaterial({ color: '#3a2a1c', transparent: true, opacity: .35 })); dot.rotation.x = -Math.PI / 2; dot.position.y = .006; g.add(dot);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 2.1, .025, 8, 40), new THREE.MeshBasicMaterial({ color: '#da291c' })); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; ring.visible = false; g.add(ring);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: logo, depthTest: true })); sp.scale.setScalar(.42); sp.position.y = h + r * 2 + .26; sp.visible = false; g.add(sp);
      scene.add(g); pins.set(c.id, { c, g, head, ring, sp, h, r });
      const lb = document.createElement('div'); lb.className = 'mlab t' + c.tier; lb.textContent = c.name; LB.appendChild(lb); labels.set(c.id, lb);
    });
  }
  function paint() {
    pins.forEach(p => {
      const i = api.info(p.c), col = i.own ? '#da291c' : i.ok ? '#3fbf4a' : '#a99a82';
      p.head.material.color.set(col); p.ring.visible = i.cur || sel === p.c.id; p.ring.material.color.set(i.cur ? '#da291c' : '#27160a');
      p.sp.visible = !!i.own; p.own = !!i.own;
      labels.get(p.c.id).classList.toggle('own', !!i.own);
    });
    host.querySelector('.mmon').textContent = api.fmt(api.money());
  }
  function card() {
    if (!sel) { SEL.hidden = true; return; }
    const c = CITIES.find(x => x.id === sel), i = api.info(c);
    const clim = [c.tags.includes('munte') && '❄️ iarna: viscol și sezon de schi', c.tags.includes('mare') && '🏖️ vara: sezonul la mare', c.tags.includes('dunare') && '🌫️ ceață pe Dunăre', c.tags.includes('campie') && '🔥 vara: caniculă', c.tags.includes('student') && '🎓 oraș studențesc', c.tags.includes('capitala') && '🚗 trafic și concerte mari'].filter(Boolean).join(' · ');
    SEL.innerHTML = `<div class="mst"><div><b>${c.name}</b><span>${countyTxt(c)} · ${c.label}</span></div><button class="mselx" aria-label="Închide">×</button></div>
<div class="mgr"><div><b>×${String(c.mult).replace('.', ',')}</b><span>clienți și prețuri</span></div><div><b>−${api.fmt(i.rent)}</b><span>chirie / zi</span></div><div><b>${i.own ? 'Nivel ' + i.own.lvl : api.fmt(i.cost)}</b><span>${i.own ? (i.net >= 0 ? '+' : '−') + api.fmt(Math.abs(i.net)) + ' / zi' : 'preț restaurant'}</span></div></div>
${clim ? `<p class="mclim">${clim}</p>` : ''}
${i.own ? `<button class="pill r" data-act="enter">${i.cur ? 'Aici ești · Joacă' : 'Intră în restaurant'}</button>` : `<button class="pill ${i.ok ? 'r' : 'w'}" data-act="buy">${i.ok ? 'Deschide restaurant · ' + api.fmt(i.cost) : 'Îți mai trebuie ' + api.fmt(i.cost - api.money())}</button>`}`;
    SEL.hidden = false;
  }
  function select(id) { sel = id; paint(); card(); if (id) api.sound('click'); }
  SEL.addEventListener('click', e => {
    if (e.target.closest('.mselx')) return select(null);
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'enter') { close(); api.enter(sel); }
    else if (api.buy(sel)) close(); else { paint(); card(); }
  });

  function place() { camera.position.set(tgt.x, tgt.y + Math.sin(pitch) * dist, tgt.z + Math.cos(pitch) * dist); camera.lookAt(tgt); }
  function resize() {
    W = host.clientWidth || 1; H = host.clientHeight || 1; R.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  function fit() { // întreaga Românie încape pe lățime
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    dist = Math.min(34, Math.max(12, 6.2 / Math.tan(hf / 2))); tgt.set(0, 0, .3);
  }
  function frame(now) {
    if (!isOpen) return;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; T += dt;
    pins.forEach(p => {
      const s = sel === p.c.id; p.head.position.y = p.h + p.r * .8 + (s ? Math.abs(Math.sin(T * 5)) * .18 : 0);
      if (p.ring.visible) { const k = 1 + Math.sin(T * 4) * .12; p.ring.scale.set(k, k, k); }
      if (p.sp.visible) p.sp.position.y = p.h + p.r * 2 + .26 + Math.sin(T * 2 + p.c.tier) * .04;
    });
    R.render(scene, camera);
    // etichete: orașele mari, ale tale și cel ales; toate când apropii harta
    const all = dist < 16;
    labels.forEach((el, id) => {
      const p = pins.get(id), show = all || p.c.tier >= 3 || p.own || sel === id;
      if (!show) { el.style.display = 'none'; return; }
      V.set(p.g.position.x, TOP + p.h + p.r * 2 + (p.own ? .55 : .08), p.g.position.z).project(camera);
      if (V.z > 1 || Math.abs(V.x) > 1.1 || Math.abs(V.y) > 1.1) { el.style.display = 'none'; return; }
      el.style.display = ''; el.classList.toggle('sel', sel === id);
      el.style.transform = `translate(${((V.x + 1) / 2 * W).toFixed(1)}px,${((1 - V.y) / 2 * H).toFixed(1)}px)`;
    });
    raf = requestAnimationFrame(frame);
  }
  // gesturi: un deget mută harta, două degete apropie / depărtează, atingere = alegi orașul
  const ptr = new Map(); let drag = null, pinch = null, moved = false;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 1) { drag = { x: e.clientX, y: e.clientY }; moved = false; } if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist }; moved = true; } });
  cv.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptr.size >= 2) { const [a, b] = [...ptr.values()]; dist = Math.max(7, Math.min(36, pinch.dist * pinch.d / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)))); place(); return; }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!moved && Math.hypot(dx, dy) > 8) moved = true; if (moved) { const k = dist * .0016; tgt.x = Math.max(-7, Math.min(7, tgt.x - dx * k)); tgt.z = Math.max(-5, Math.min(5, tgt.z - dy * k * 1.3)); drag = { x: e.clientX, y: e.clientY }; place(); } }
  });
  const up = e => { if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (!ptr.size) { if (!moved) tap(e.clientX, e.clientY); drag = null; } else { const [a] = [...ptr.values()]; drag = { x: a.x, y: a.y }; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(7, Math.min(36, dist * (e.deltaY > 0 ? 1.1 : .9))); place(); }, { passive: false });
  function tap(x, y) {
    const r = cv.getBoundingClientRect(); let best = null, bd = 34;
    pins.forEach(p => { V.set(p.g.position.x, TOP + p.h * .6, p.g.position.z).project(camera); const d = Math.hypot((V.x + 1) / 2 * W - (x - r.left), (1 - V.y) / 2 * H - (y - r.top)); if (d < bd) { bd = d; best = p.c.id; } });
    select(best);
  }
  function open(focus) {
    if (!R) init();
    host.hidden = false; isOpen = true; resize(); fit(); place(); sel = focus || null; paint(); card();
    last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function close() { isOpen = false; host.hidden = true; cancelAnimationFrame(raf); api.closed && api.closed(); }
  addEventListener('resize', () => { if (isOpen) { resize(); place(); } });
  return { open, close, get isOpen() { return isOpen; }, refresh() { if (isOpen) { paint(); card(); } } };
}
