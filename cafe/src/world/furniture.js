import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { addBoxCollider, addCollider, box, cyl, mat, shade } from '../core/helpers.js';
import { scene } from '../core/renderer.js';
import { PI } from '../core/util.js';
import { WALL_H } from './floor1.js';
import { rnd } from './textures.js';

/* ================= furniture ================= */
export const WOOD = '#d9a982', WOOD_D = '#a8775a', CREAM = '#fff7ee', METAL = '#2c2a2e', ROSE = '#d9898a';
export const metalM = mat(METAL, { roughness: 0.45, metalness: 0.6 });
export const steelM = mat('#d8d8de', { roughness: 0.25, metalness: 0.75 });
export const brassM = mat('#d4a95c', { roughness: 0.3, metalness: 0.8 });
export const marbleM = mat('#f6f1ec', { roughness: 0.22 });
export const leafMs = ['#5f9e6e', '#74b383', '#4f8a5f'].map(c => mat(c, { roughness: 0.6, side: THREE.DoubleSide }));
const geoCache = new Map();
function rgeo(w, h, d, r) {
  const k = [w, h, d, r].join();
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.999));
  return geoCache.get(k);
}
export function rbox(w, h, d, r, color, x, y, z, parent = scene) {
  const m = shade(new THREE.Mesh(rgeo(w, h, d, r), typeof color === 'string' ? mat(color) : color));
  m.position.set(x, y, z); parent.add(m); return m;
}
export function cup(x, z, c = '#ffffff', y = 0.78, parent = scene) {
  cyl(0.11, 0.11, 0.012, c, x, y + 0.006, z, parent);
  cyl(0.065, 0.05, 0.1, c, x, y + 0.062, z, parent);
  cyl(0.055, 0.055, 0.005, '#7b4a33', x, y + 0.108, z, parent);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12), mat(c)); h.position.set(x + 0.07, y + 0.065, z); parent.add(h);
}
export function bistroChair(x, z, ry, color) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
    const l = cyl(0.016, 0.016, 0.44, metalM, a, 0.22, b, g); l.rotation.z = -a * 0.25; l.rotation.x = b * 0.25;
  }
  rbox(0.46, 0.09, 0.46, 0.04, color, 0, 0.45, 0, g);
  for (const sx of [-1, 1]) { const p = cyl(0.014, 0.014, 0.38, metalM, sx * 0.18, 0.67, -0.21, g); p.rotation.x = -0.1; }
  const back = rbox(0.46, 0.26, 0.06, 0.03, color, 0, 0.86, -0.23, g); back.rotation.x = -0.12;
  addBoxCollider(x, z, 0.27, 0.27);
}
export function tubChair(x, z, ry, color) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  for (const [a, b] of [[-0.24, -0.22], [0.24, -0.22], [-0.24, 0.22], [0.24, 0.22]]) cyl(0.025, 0.018, 0.16, WOOD_D, a, 0.08, b, g);
  rbox(0.72, 0.24, 0.62, 0.09, color, 0, 0.28, 0, g);
  rbox(0.5, 0.09, 0.48, 0.045, color, 0, 0.44, 0.04, g).material.color.offsetHSL(0, 0, 0.05);
  rbox(0.72, 0.46, 0.16, 0.08, color, 0, 0.6, -0.24, g);
  for (const sx of [-1, 1]) rbox(0.12, 0.3, 0.56, 0.06, color, sx * 0.31, 0.5, 0, g);
  addBoxCollider(x, z, 0.32, 0.32);
}
export function roundTable(x, z) {
  cyl(0.5, 0.5, 0.05, marbleM, x, 0.75, z);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 6, 48), brassM); rim.rotation.x = PI / 2; rim.position.set(x, 0.75, z); scene.add(rim);
  cyl(0.035, 0.035, 0.72, metalM, x, 0.37, z);
  for (const r of [0, PI / 2]) { const b = box(0.62, 0.03, 0.06, metalM, x, 0.02, z); b.rotation.y = r + PI / 4; }
  addBoxCollider(x, z, 0.5, 0.5);
}
export function woodTable(x, z) {
  rbox(1.6, 0.07, 1.0, 0.03, '#c58f63', x, 0.76, z);
  for (const [a, b] of [[-0.7, -0.4], [0.7, -0.4], [-0.7, 0.4], [0.7, 0.4]]) cyl(0.035, 0.024, 0.72, WOOD_D, x + a, 0.36, z + b);
  addBoxCollider(x, z, 0.8, 0.5);
}
export function plant(x, z, s = 1, kind = 0, pot = '#e7a07c') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  const p = cyl(0.3, 0.23, 0.55, pot, 0, 0.275, 0, g);
  cyl(0.32, 0.31, 0.06, pot, 0, 0.55, 0, g); cyl(0.27, 0.27, 0.02, '#5a4032', 0, 0.56, 0, g);
  const leafGeo = new THREE.SphereGeometry(1, 14, 8);
  if (kind === 0) {                                  // monstera-ish
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * PI * 2 + rnd(-.2, .2), r = rnd(0.12, 0.38), y = rnd(0.85, 1.45);
      const stem = cyl(0.012, 0.012, y - 0.55, leafMs[2], Math.cos(a) * r * 0.5, (y + 0.55) / 2, Math.sin(a) * r * 0.5, g);
      stem.rotation.z = -Math.cos(a) * 0.3; stem.rotation.x = Math.sin(a) * 0.3;
      const l = new THREE.Mesh(leafGeo, leafMs[i % 3]); l.castShadow = true;
      l.scale.set(0.26, 0.02, 0.18); l.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      l.rotation.set(0, -a, rnd(-0.6, -0.2)); g.add(l);
    }
  } else {                                           // little tree
    cyl(0.03, 0.04, 1.4, '#7a5236', 0, 1.25, 0, g);
    for (let i = 0; i < 26; i++) {
      const l = new THREE.Mesh(leafGeo, leafMs[i % 3]); l.castShadow = true;
      const a = rnd(0, PI * 2), r = rnd(0.05, 0.42), y = rnd(1.35, 2.15);
      l.scale.set(0.13, 0.03, 0.09); l.position.set(Math.cos(a) * r, y, Math.sin(a) * r); l.rotation.set(rnd(-.5, .5), a, rnd(-.6, .6)); g.add(l);
    }
  }
  addCollider(p, 0.05);
  return g;
}
export function pendant(x, z, y = 2.45, shadeC = '#2c2a2e') {
  cyl(0.008, 0.008, WALL_H - y, '#333', x, (WALL_H + y) / 2, z);
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.26, 0.24, 28, 1, true), mat(shadeC, { roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }));
  s.position.set(x, y, z); s.castShadow = true; scene.add(s);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff1cf' })); b.position.set(x, y - 0.1, z); scene.add(b);
}

