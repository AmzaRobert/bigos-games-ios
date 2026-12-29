// BIGOS Tycoon – mai puține „draw calls”: piesele care nu se mișcă una față de alta se lipesc într-o singură geometrie.
// Culoarea, luciul și lumina proprie a fiecărei piese se păstrează pe vârfuri, deci arată la fel ca înainte.
import * as THREE from './vendor/three.module.min.js';

// ---------- resurse folosite în comun (nu se eliberează niciodată) ----------
const SHARED = new WeakSet();
export const share = x => { if (x) { SHARED.add(x); if (x.map) SHARED.add(x.map); } return x; };
// eliberează memoria video a unui obiect scos din scenă (doar ce e numai al lui)
export function disposeTree(root) {
  if (!root) return;
  root.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.isSprite && !SHARED.has(o.geometry)) o.geometry.dispose();
    if (o.material) [].concat(o.material).forEach(m => {
      if (SHARED.has(m)) return;
      ['map', 'emissiveMap', 'normalMap'].forEach(k => { if (m[k] && !SHARED.has(m[k])) m[k].dispose(); });
      m.dispose();
    });
  });
}

// ---------- materialul comun ----------
// aSurf = [asprime, metal, culoare din paletă (0 = fixă), lumină proprie din paletă (0 = fixă)], aEm = lumina proprie
export const PAL_N = 8;
function patch(sh) {
  sh.uniforms.pal = { value: this.userData.pal };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\nattribute vec4 aSurf; attribute vec3 aEm; uniform vec3 pal[${PAL_N}]; varying vec2 vRM; varying vec3 vEm;`)
    .replace('#include <color_vertex>', `#include <color_vertex>
vRM = aSurf.xy; vEm = aEm;
if (aSurf.z > .5) vColor.rgb = pal[int(aSurf.z + .5) - 1];
if (aSurf.w > .5) vEm = pal[int(aSurf.w + .5) - 1];`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vRM; varying vec3 vEm;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vEm;');
}
export function uberMat(pal) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.userData.pal = pal || new Float32Array(PAL_N * 3); m.onBeforeCompile = patch; return m;
}
export const UBER = share(uberMat());
const BLOBM = new Map(); // umbrele moi de sub obiecte, pe texturi
function blobMerged(map) {
  if (!BLOBM.has(map)) BLOBM.set(map, share(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, vertexColors: true })));
  return BLOBM.get(map);
}

// umbra o fac doar piesele destul de mari (sunt primele în index), nu și susanul, nasturii sau ochii
const full = { onBeforeShadow(r, o, c, s, g) { if (g.userData.cast != null) g.setDrawRange(0, g.userData.cast); }, onAfterShadow(r, o, c, s, g) { g.setDrawRange(0, Infinity); } };
export class UMesh extends THREE.Mesh {}
export class UInst extends THREE.InstancedMesh {}
Object.assign(UMesh.prototype, full); Object.assign(UInst.prototype, full);

const flatC = new WeakMap();
function flatGeo(g) { if (!flatC.has(g)) { const f = g.index ? g.toNonIndexed() : g.clone(); f.computeVertexNormals(); flatC.set(g, f); } return flatC.get(g); }
const V = new THREE.Vector3(), N3 = new THREE.Matrix3(), COL = new THREE.Color();
const CAST_MIN = .07;

// L = [{ geo, mat, m (matrice), cast }]; kind: 'uber' | 'blob' | 'plain'
export function join(L, kind, slots) {
  L = L.map(x => ({ ...x, geo: kind === 'uber' && x.mat.flatShading ? flatGeo(x.geo) : x.geo, dbl: kind === 'uber' && x.mat.side === THREE.DoubleSide }));
  if (kind === 'uber') L.forEach(x => { if (!x.cast) return; if (!x.geo.boundingSphere) x.geo.computeBoundingSphere(); x.cast = x.geo.boundingSphere.radius * x.m.getMaxScaleOnAxis() >= CAST_MIN; });
  L.sort((a, b) => (b.cast ? 1 : 0) - (a.cast ? 1 : 0)); // sortare stabilă: întâi cele care fac umbră
  let nv = 0, ni = 0; L.forEach(x => { const k = x.dbl ? 2 : 1, p = x.geo.attributes.position.count; nv += p * k; ni += (x.geo.index ? x.geo.index.count : p) * k; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const U = kind === 'uber' ? null : new Float32Array(nv * 2), C = kind === 'uber' ? new Float32Array(nv * 3) : kind === 'blob' ? new Float32Array(nv * 4) : null;
  const S = kind === 'uber' ? new Float32Array(nv * 4) : null, E = kind === 'uber' ? new Float32Array(nv * 3) : null;
  let v = 0, i = 0, castN = 0;
  for (const x of L) {
    const g = x.geo, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, ix = g.index, sl = slots && slots.get(x.mat);
    N3.getNormalMatrix(x.m);
    const rgb = x.mat && x.mat.color; if (kind === 'uber') COL.copy(x.mat.emissive).multiplyScalar(x.mat.emissiveIntensity);
    for (let side = 0; side < (x.dbl ? 2 : 1); side++) {
      const v0 = v, sg = side ? -1 : 1;
      for (let k = 0; k < p.count; k++, v++) {
        V.fromBufferAttribute(p, k).applyMatrix4(x.m).toArray(P, v * 3);
        V.fromBufferAttribute(n, k).applyMatrix3(N3).normalize().multiplyScalar(sg).toArray(N, v * 3);
        if (U && uv) { U[v * 2] = uv.getX(k); U[v * 2 + 1] = uv.getY(k); }
        if (kind === 'uber') {
          if (g.attributes.aSurf) { for (let q = 0; q < 3; q++) { C[v * 3 + q] = g.attributes.color.array[k * 3 + q]; E[v * 3 + q] = g.attributes.aEm.array[k * 3 + q]; } for (let q = 0; q < 4; q++) S[v * 4 + q] = g.attributes.aSurf.array[k * 4 + q]; continue; } // piesă deja lipită
          rgb.toArray(C, v * 3); COL.toArray(E, v * 3);
          S[v * 4] = x.mat.roughness; S[v * 4 + 1] = x.mat.metalness; S[v * 4 + 2] = sl ? sl[0] : 0; S[v * 4 + 3] = sl ? sl[1] : 0;
        } else if (kind === 'blob') { rgb.toArray(C, v * 4); C[v * 4 + 3] = x.mat.opacity; }
      }
      const cnt = ix ? ix.count : p.count;
      for (let k = 0; k < cnt; k++) { const q = side ? k - k % 3 + (2 - k % 3) : k; I[i++] = v0 + (ix ? ix.getX(q) : q); }
    }
    if (x.cast) castN = i;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (U) out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  if (C) out.setAttribute('color', new THREE.BufferAttribute(C, kind === 'blob' ? 4 : 3));
  if (S) { out.setAttribute('aSurf', new THREE.BufferAttribute(S, 4)); out.setAttribute('aEm', new THREE.BufferAttribute(E, 3)); }
  out.setIndex(new THREE.BufferAttribute(I, 1)); out.computeBoundingSphere();
  out.userData.cast = castN;
  return out;
}

const isUber = m => m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !m.map && !m.normalMap && !m.transparent && !m.wireframe;
// Lipește piesele din „root”. Un copil cu userData.live rămâne separat (se mișcă sau se ascunde singur) și se lipește în interiorul lui.
export function bake(root, slots) {
  const uber = [], blobs = new Map(), byMat = new Map(), keep = [];
  const add = (map, k, x) => { if (!map.has(k)) map.set(k, []); map.get(k).push(x); };
  const walk = (o, m) => {
    for (const c of o.children) {
      if (c.userData.live) { if (o !== root) throw new Error('live trebuie să fie copil direct'); keep.push(c); if (!c.isMesh) bake(c, slots); continue; }
      c.updateMatrix(); const mm = m.clone().multiply(c.matrix);
      if (c.isMesh && !c.isInstancedMesh && !Array.isArray(c.material)) {
        const x = { o: c, geo: c.geometry, mat: c.material, m: mm, cast: c.castShadow };
        if (c.material.userData.blob) add(blobs, c.material.map, x); else if (isUber(c.material)) uber.push(x); else add(byMat, c.material.uuid, x);
        if (c.children.length) walk(c, mm);
      } else if (c.isMesh || c.isSprite || c.isLight) { c.matrix.copy(mm); c.matrixAutoUpdate = false; keep.push(c); }
      else walk(c, mm);
    }
  };
  walk(root, new THREE.Matrix4());
  const out = [];
  if (uber.length) { const m = new UMesh(join(uber, 'uber', slots), UBER); m.castShadow = m.geometry.userData.cast > 0; m.receiveShadow = true; out.push(m); }
  byMat.forEach(L => {
    if (L.length === 1) { const c = L[0].o; c.children.length = 0; c.matrix.copy(L[0].m); c.matrixAutoUpdate = false; out.push(c); return; }
    const m = new UMesh(join(L, 'plain'), L[0].mat); m.castShadow = m.geometry.userData.cast > 0; m.receiveShadow = L.some(x => x.o.receiveShadow); m.renderOrder = L[0].o.renderOrder; out.push(m);
    L.forEach(x => { if (!SHARED.has(x.geo)) x.geo.dispose(); });
  });
  blobs.forEach((L, map) => { const m = new UMesh(join(L, 'blob'), blobMerged(map)); m.renderOrder = 1; out.push(m); });
  root.children.slice().forEach(c => root.remove(c));
  out.concat(keep).forEach(c => { c.parent && c.parent.remove(c); root.add(c); });
  return root;
}
// model fix folosit de mai multe ori: se lipește o dată, apoi se copiază doar legăturile (aceeași geometrie)
const TPL = new Map();
export function once(key, make) {
  if (!TPL.has(key)) { const g = bake(make()); g.traverse(o => { if (o.isMesh) { share(o.geometry); share(o.material); } }); TPL.set(key, g); }
  return TPL.get(key).clone(true);
}
