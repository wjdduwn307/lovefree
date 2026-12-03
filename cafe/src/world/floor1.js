import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { addBoxCollider, addCollider, box, cyl, floor, makeLabel, mat, shade, sphere } from '../core/helpers.js';
import { camera, scene } from '../core/renderer.js';
import { PI } from '../core/util.js';
import { decorate, makeCharacter } from './characters.js';
import { METAL, ROSE, WOOD, WOOD_D, bistroChair, brassM, cup, leafMs, marbleM, metalM, pendant, plant, rbox, roundTable, steelM, tubChair, woodTable } from './furniture.js';
import { artTex, brickTex, menuTex, neonTex, plasterTex, rnd, rugTex, tileTex, viewTex, woodFloorTex } from './textures.js';

/* ================= room shell ================= */
export const WALL_H = 4.2;
export const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mat('#f2d6cb'));
ground.rotation.x = -PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
floor(-13, -9, 13, 9, '#ffffff').material.map = woodFloorTex;
floor(-6.6, -9, 6.6, -6.4, '#ffffff', 0.003).material.map = tileTex;
export const wall = (cx, cz, w, d, h, m) => { const mesh = box(w, h, d, m, cx, h / 2, cz); addCollider(mesh); return mesh; };
// walls that block the rotated camera fade out (every wall-mounted thing joins its wall's group)
const fadeM = (c, o = {}) => mat(c, { transparent: true, ...o });
export const WALLFADE = {
  n: { mats: [], sprites: [], test: () => camera.position.z < -8.6 },
  w: { mats: [], sprites: [], test: () => camera.position.x < -12.6 },
  s: { mats: [], sprites: [], test: () => camera.position.z > 8.6 },
  e: { mats: [], sprites: [], test: () => camera.position.x > 12.6 },
};
export const wm = (side, c, o) => { const m = fadeM(c, o); if (o && o.opacity != null) m.userData.base = o.opacity; WALLFADE[side].mats.push(m); return m; };
export const wb = (side, o) => { const m = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, ...o }); WALLFADE[side].mats.push(m); return m; };
function wallPlane(side, w, h, m, x, y, z) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z);
  p.rotation.y = { n: 0, w: PI / 2, e: -PI / 2, s: PI }[side]; scene.add(p); return p;
}
wall(0, -9, 26.3, 0.3, WALL_H, wm('n', '#ffffff', { map: brickTex }));
wall(-13, 0, 0.3, 18, WALL_H, wm('w', '#ffffff', { map: plasterTex }));
wall(13, 0, 0.3, 18, WALL_H, wm('e', '#ffffff', { map: plasterTex }));
// wainscoting + rails on side walls
for (const [side, x, dir] of [['w', -12.83, 1], ['e', 12.83, -1]]) {
  const panelM = wm(side, '#e9c4b6'), railM = wm(side, '#b98a6c');
  box(0.04, 1.1, 18, panelM, x, 0.55, 0);
  box(0.08, 0.06, 18, railM, x + dir * 0.02, 1.13, 0);
  box(0.06, 0.12, 18, railM, x + dir * 0.01, 0.06, 0);
  for (let z = -8.4; z <= 8.4; z += 1.2) box(0.05, 0.9, 0.04, railM, x + dir * 0.02, 0.55, z);
  // string lights along the top
  const bulbM = wb(side, { color: '#ffe2a8' });
  for (let z = -8.6; z <= 8.6; z += 0.36) {
    const f = ((z + 8.6) % 3) / 3, y = 3.95 - Math.sin(f * PI) * 0.28;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), bulbM); b.position.set(x + dir * 0.06, y, z); scene.add(b);
  }
}
// east windows: outside view + glass + frame + sill + curtains
function windowAt(side, x, z, w, h, yc, curtains) {
  const dir = side === 'e' ? -1 : 1, frameM = wm(side, '#ffffff'), viewM = wb(side, { map: viewTex }), glassM = wm(side, '#dff1fb', { opacity: 0.18, roughness: 0.05 });
  wallPlane(side, w, h, viewM, x + dir * 0.01, yc, z);
  wallPlane(side, w, h, glassM, x + dir * 0.03, yc, z);
  const t = 0.09;
  box(0.1, t, w + t * 2, frameM, x + dir * 0.05, yc + h / 2 + t / 2, z); box(0.1, t, w + t * 2, frameM, x + dir * 0.05, yc - h / 2 - t / 2, z);
  for (const s of [-1, 1]) box(0.1, h, t, frameM, x + dir * 0.05, yc, z + s * (w / 2 + t / 2));
  box(0.06, h, 0.05, frameM, x + dir * 0.05, yc, z); box(0.06, 0.05, w, frameM, x + dir * 0.05, yc + h * 0.22, z);
  box(0.24, 0.06, w + 0.4, frameM, x + dir * 0.12, yc - h / 2 - 0.1, z);
  if (curtains) {
    const cM = wm(side, '#f7d6da');
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) cyl(0.05, 0.06, h + 0.5, cM, x + dir * 0.14, yc + 0.1, z + s * (w / 2 + 0.12 + k * 0.08), scene, 10);
    box(0.04, 0.04, w + 1.2, wm(side, '#b98a6c'), x + dir * 0.14, yc + h / 2 + 0.38, z);
  }
}
for (const z of [-4.6, 0.4, 5.4]) windowAt('e', 12.84, z, 2.4, 2.1, 2.45, true);
// art frames between the east windows
[[-2.1, 0], [2.9, 1]].forEach(([z, i]) => {
  box(0.05, 1.12, 0.92, wm('e', '#b98a6c'), 12.81, 2.4, z);
  wallPlane('e', 0.78, 0.98, wm('e', '#ffffff', { map: artTex(i) }), 12.78, 2.4, z);
});

export const DOOR = { x: 2.2, half: 1.0 };            // entrance gap in the south wall
const southM = wm('s', '#f6e4d8');
wall((-13.15 + DOOR.x - DOOR.half) / 2, 9, DOOR.x - DOOR.half + 13.15, 0.3, 0.6, southM);
wall((DOOR.x + DOOR.half + 13.15) / 2, 9, 13.15 - DOOR.x - DOOR.half, 0.3, 0.6, southM);
{
  const frameM = fadeM(WOOD_D), glassM = fadeM('#ffe3ea', { opacity: 0.45, roughness: 0.2 }), knobM = fadeM('#ffd27a', { metalness: 0.4, roughness: 0.3 });
  glassM.userData.base = 0.45;
  WALLFADE.s.mats.push(frameM, glassM, knobM);
  for (const sx of [-1, 1]) { const post = box(0.16, 2.6, 0.32, frameM, DOOR.x + sx * (DOOR.half + 0.08), 1.3, 9); addCollider(post); }
  box(DOOR.half * 2 + 0.32, 0.18, 0.32, frameM, DOOR.x, 2.69, 9);
  for (const sx of [-1, 1]) {                    // double glass doors, slightly ajar outward
    const g = new THREE.Group(); g.position.set(DOOR.x + sx * DOOR.half, 0, 9.05); g.rotation.y = sx * 0.35; scene.add(g);
    box(DOOR.half, 2.3, 0.06, glassM, -sx * DOOR.half / 2, 1.2, 0, g);
    box(0.05, 0.3, 0.08, knobM, -sx * (DOOR.half - 0.15), 1.1, 0.03, g);
  }
  addBoxCollider(DOOR.x, 9.35, DOOR.half, 0.2);   // you stop at the threshold
  const mat_ = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), mat('#e98f8f'));
  mat_.rotation.x = -PI / 2; mat_.position.set(DOOR.x, 0.01, 8.3); mat_.receiveShadow = true; scene.add(mat_);
  const ds = makeLabel('🚪 출입구', { size: 40 }); ds.position.set(DOOR.x, 3.15, 9); scene.add(ds); WALLFADE.s.sprites.push(ds.material);
}

/* ---------- barista zone (north) ---------- */
export const CZ = -7.2;          // front counter
rbox(10, 0.96, 0.9, 0.03, '#f0cfc0', 0, 0.52, CZ);
for (let x = -4.88; x <= 4.9; x += 0.14) box(0.09, 0.82, 0.03, WOOD, x, 0.53, CZ + 0.46);
box(10, 0.1, 0.84, '#6f5245', 0, 0.05, CZ);
rbox(10.3, 0.07, 1.12, 0.03, marbleM, 0, 1.03, CZ - 0.04);
addBoxCollider(0, CZ, 5.15, 0.56);
// back counter + shelves against the brick wall
rbox(11.6, 0.94, 0.5, 0.03, '#e7c9b8', 0, 0.47, -8.6);
rbox(11.8, 0.06, 0.56, 0.02, marbleM, 0, 0.97, -8.58);
for (const sx of [-1, 1]) for (const y of [1.85, 2.45]) {
  box(2.8, 0.06, 0.3, wm('n', WOOD), sx * 4.7, y, -8.7);
  for (let k = 0; k < 6; k++) {
    const x = sx * 4.7 - 1.15 + k * 0.46;
    if (k % 3 === 0) cyl(0.08, 0.08, 0.22, mat(['#f6d6a8', '#e8f0e8', '#f7d6da'][k % 3], { transparent: true, opacity: 0.85 }), x, y + 0.14, -8.7);
    else { cup(x, -8.7, ['#ffffff', '#ffd6e0', '#cfe8f7', '#ffe08a'][(k + (y > 2 ? 1 : 0)) % 4], y + 0.03); }
  }
}
plant(-4.0, -8.68, 0.32, 0, '#ffffff').position.y = 2.48;
// chalkboard menu, neon sign, clock
box(4.4, 1.8, 0.06, wm('n', '#8a6248'), 0, 3.05, -8.82);
wallPlane('n', 4.2, 1.72, wm('n', '#ffffff', { map: menuTex }), 0, 3.05, -8.78);
wallPlane('n', 3.2, 0.8, wb('n', { map: neonTex }), -4.7, 3.35, -8.82);
{
  cyl(0.36, 0.36, 0.05, wm('n', '#ffffff'), 4.7, 3.35, -8.82).rotation.x = PI / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 32), wm('n', '#b98a6c')); ring.position.set(4.7, 3.35, -8.79); scene.add(ring);
  const hm = wm('n', '#3b2a33');
  const h1 = box(0.03, 0.2, 0.01, hm, 4.7, 3.43, -8.78); h1.rotation.z = -0.5;
  const h2 = box(0.025, 0.28, 0.01, hm, 4.7, 3.35, -8.78); h2.geometry.translate(0, 0.14, 0); h2.position.y = 3.35; h2.rotation.z = 2.1;
}
// espresso machine
{
  const g = new THREE.Group(); g.position.set(-2.9, 1.065, CZ - 0.12); scene.add(g);
  rbox(1.05, 0.5, 0.55, 0.05, steelM, 0, 0.25, 0, g);
  for (const sx of [-1, 1]) rbox(0.04, 0.46, 0.5, 0.02, '#ff8fab', sx * 0.53, 0.25, 0, g);
  rbox(1.0, 0.04, 0.5, 0.02, METAL, 0, 0.52, 0, g);
  for (let i = 0; i < 4; i++) cup(-0.33 + i * 0.22, -0.05, '#ffffff', 0.54, g);
  for (const sx of [-1, 1]) {
    cyl(0.075, 0.075, 0.08, steelM, sx * 0.22, 0.17, 0.24, g);
    cyl(0.062, 0.05, 0.05, METAL, sx * 0.22, 0.11, 0.27, g);
    box(0.04, 0.04, 0.24, METAL, sx * 0.22, 0.11, 0.42, g);
    const gauge = cyl(0.05, 0.05, 0.02, '#ffffff', sx * 0.12, 0.38, 0.28, g); gauge.rotation.x = PI / 2;
  }
  box(0.82, 0.04, 0.2, METAL, 0, 0.02, 0.32, g);
  const wand = cyl(0.012, 0.012, 0.32, steelM, 0.45, 0.16, 0.28, g); wand.rotation.z = 0.35;
}
// grinder
cyl(0.12, 0.12, 0.32, METAL, -4.25, 1.23, CZ - 0.15); rbox(0.28, 0.08, 0.3, 0.02, METAL, -4.25, 1.1, CZ - 0.15);
cyl(0.16, 0.07, 0.3, mat('#6b4226', { transparent: true, opacity: 0.75, roughness: 0.2 }), -4.25, 1.54, CZ - 0.15);
// register + tip jar
{ cyl(0.05, 0.08, 0.16, METAL, 0.6, 1.15, CZ - 0.1); const tab = rbox(0.42, 0.3, 0.03, 0.02, '#1f1f22', 0.6, 1.32, CZ - 0.12); tab.rotation.x = -0.5; }
cyl(0.09, 0.09, 0.2, mat('#e8f4fb', { transparent: true, opacity: 0.5, roughness: 0.1 }), 1.3, 1.17, CZ + 0.18);
// pastry display case
{
  const x = 3.4, z = CZ - 0.05;
  rbox(2.0, 0.12, 0.8, 0.03, WOOD_D, x, 1.12, z);
  const glass = box(2.0, 0.6, 0.8, mat('#eef8ff', { transparent: true, opacity: 0.2, roughness: 0.05 }), x, 1.48, z); glass.castShadow = false;
  box(1.9, 0.02, 0.72, marbleM, x, 1.42, z);
  for (let i = 0; i < 3; i++) {
    const cx = x - 0.6 + i * 0.6;
    for (let k = 0; k < 3; k++) cyl(0.15, 0.15, 0.045, ['#fff1e6', '#ff9fb8', '#fff7ee', '#8b5a3c', '#ffe08a', '#fff7ee', '#ffd6e0', '#7fcfa6', '#fff7ee'][i * 3 + k], cx, 1.205 + k * 0.045, z + 0.1);
    for (let k = 0; k < 5; k++) sphere(0.022, '#e63950', cx + Math.cos(k * 1.26) * 0.1, 1.35, z + 0.1 + Math.sin(k * 1.26) * 0.1);
    const mc = ['#ffb3c6', '#cfe8f7', '#d8cfff', '#ffe08a', '#b8e6c8'];
    for (let k = 0; k < 4; k++) cyl(0.05, 0.05, 0.05, mc[(i + k) % 5], cx - 0.18 + k * 0.12, 1.46, z - 0.18);
  }
  for (let k = 0; k < 4; k++) { const cr = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.035, 8, 14, PI), mat('#e2a55a')); cr.position.set(x - 0.7 + k * 0.45, 1.44, z + 0.15); cr.rotation.x = -PI / 2; scene.add(cr); }
}
// syrups, jars, bags on the back counter
for (let i = 0; i < 7; i++) { const x = -5.4 + i * 0.22; cyl(0.04, 0.045, 0.3, ['#c0392b', '#e67e22', '#8e5a3c', '#f1c40f', '#a0522d', '#d35400', '#6d4c41'][i], x, 1.15, -8.62); cyl(0.02, 0.02, 0.06, METAL, x, 1.33, -8.62); }
for (let i = 0; i < 3; i++) rbox(0.3, 0.42, 0.16, 0.05, '#a67b5b', 2.2 + i * 0.4, 1.2, -8.62);
for (let i = 0; i < 2; i++) { cyl(0.06, 0.07, 0.16, steelM, -1.4 + i * 0.2, 1.08, -8.55); }
export const barista = makeCharacter('#ffffff', '#4a3a2a'); barista.position.set(0, 0, -7.95);
{ const apron = rbox(0.5, 0.5, 0.06, 0.03, '#8a5a44', 0, 0.55, 0.3, barista.userData.inner); apron.castShadow = false; }
decorate(barista, { name: '바리스타', level: null }); addBoxCollider(0, -7.95, 0.4, 0.3);

/* ---------- lights ---------- */
for (const x of [-3, 0, 3]) pendant(x, CZ, 2.6, '#c98a4b');
for (const [x, z] of [[-4.4, -3.4], [-0.9, -3.4], [-4.4, 2.6], [-0.9, 2.6]]) pendant(x, z, 2.35);
for (const [x, z] of [[5.4, -3.4], [10.0, -3.4], [5.4, 2.6], [10.0, 2.6]]) pendant(x, z, 2.4, '#ffffff');
for (const [x, z, i] of [[0, CZ, 9], [-2.65, -3.4, 7], [-2.65, 2.6, 7], [7.7, -3.4, 7], [7.7, 2.6, 7], [-10.6, -3.6, 6], [-10.6, 3.6, 6]]) {
  const pl = new THREE.PointLight('#ffcf9a', i, 9, 2); pl.position.set(x, 2.25, z); scene.add(pl);
}

/* ---------- plants, rug ---------- */
plant(-12.3, -8.3, 1, 1); plant(12.3, -8.3, 1.05, 0); plant(-12.3, 8.3, 1, 0, '#ffffff');
plant(-6.8, 8.2, 0.85, 0); plant(3.75, 8.3, 0.85, 1, '#ffffff'); plant(-6.3, -6.6, 0.8, 1); plant(6.3, -6.6, 0.8, 0, '#ffffff');
const rugM = new THREE.Mesh(new THREE.PlaneGeometry(6, 9.4), mat('#ffffff', { map: rugTex })); rugM.rotation.x = -PI / 2; rugM.position.set(-2.65, 0.008, -0.4); rugM.receiveShadow = true; scene.add(rugM);

/* ---------- tables with seats ---------- */
export const TABLES = {};
const CHAIR_COLORS = ['#e7a3a3', '#9fc3a8', '#f0c987', '#a9b8e0'];
// booths (벽으로 분리된 자리): channel-tufted sofa benches along the west wall
function boothSofa(x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  rbox(1.9, 0.3, 0.56, 0.03, WOOD_D, 0, 0.15, 0, g);
  rbox(1.86, 0.15, 0.5, 0.07, ROSE, 0, 0.37, 0.02, g);
  rbox(1.96, 0.86, 0.1, 0.02, WOOD_D, 0, 0.73, -0.28, g);
  for (let i = 0; i < 6; i++) rbox(0.3, 0.6, 0.14, 0.065, ROSE, -0.78 + i * 0.312, 0.78, -0.2, g);
  box(1.98, 0.05, 0.18, WOOD, 0, 1.18, -0.27, g);
  addCollider(g);
}
for (let i = 0; i < 4; i++) {
  const bx = -10.7, bz = -5.4 + i * 3.6, id = 'b' + i;
  rbox(1.25, 0.06, 0.8, 0.03, '#c58f63', bx, 0.76, bz); cyl(0.045, 0.045, 0.72, metalM, bx, 0.37, bz); cyl(0.24, 0.28, 0.03, metalM, bx, 0.015, bz);
  addBoxCollider(bx, bz, 0.62, 0.4);
  boothSofa(bx, bz - 0.85, 0); boothSofa(bx, bz + 0.85, PI);
  cup(bx - 0.25, bz - 0.1, '#ffffff', 0.79);
  const sc = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, PI), wb('w', { color: '#ffe7b8' })); sc.rotation.y = PI / 2; sc.position.set(-12.84, 2.2, bz); scene.add(sc);
  windowAt('w', -12.84, bz, 1.5, 1.15, 3.05, false);
  TABLES[id] = { kind: 'booth', seats: [{ x: bx, z: bz - 0.8, ry: 0 }, { x: bx, z: bz + 0.8, ry: PI }], stand: { x: bx + 2.3, z: bz + 0.8 } };
}
for (let i = 0; i <= 4; i++) {         // partitions: wood panel + planter
  const z = -7.2 + i * 3.6;
  const p = box(4.3, 1.3, 0.14, WOOD_D, -10.85, 0.65, z); addCollider(p);
  for (let k = -2; k <= 2; k++) box(0.03, 1.1, 0.15, '#94684f', -10.85 + k * 0.8, 0.65, z);
  box(4.3, 0.24, 0.26, '#efe3d6', -10.85, 1.42, z);
  for (let k = 0; k < 16; k++) { const l = sphere(rnd(0.1, 0.17), leafMs[k % 3], -12.85 + k * 0.27, 1.6 + rnd(0, .1), z + rnd(-.06, .06)); l.scale.y = 0.8; }
  for (let k = 0; k < 6; k++) sphere(0.07, leafMs[k % 3], -12.5 + k * 0.7, 1.32, z + 0.14);
}
// 2인석
const TWO = [[-4.4, -3.4], [-0.9, -3.4], [-4.4, 2.6], [-0.9, 2.6]];
TWO.forEach(([x, z], i) => {
  roundTable(x, z);
  bistroChair(x, z - 0.85, 0, CHAIR_COLORS[i % 4]); bistroChair(x, z + 0.85, PI, CHAIR_COLORS[(i + 1) % 4]);
  cup(x + 0.15, z - 0.15, '#ffffff', 0.775);
  TABLES['t' + i] = { kind: 'two', seats: [{ x, z: z - 0.85, ry: 0 }, { x, z: z + 0.85, ry: PI }], stand: { x, z: z + 1.9 } };
});
// 4인석
const FOUR = [[5.4, -3.4], [10.0, -3.4], [5.4, 2.6], [10.0, 2.6]];
FOUR.forEach(([x, z], i) => {
  woodTable(x, z);
  const c = ['#c9a7d8', '#e8b49a', '#9fc3a8', '#e7a3a3'][i];
  for (const dx of [-0.45, 0.45]) { tubChair(x + dx, z - 0.9, 0, c); tubChair(x + dx, z + 0.9, PI, c); }
  cup(x - 0.4, z + 0.1, '#cfe8f7', 0.795); cup(x + 0.35, z - 0.15, '#ffffff', 0.795);
  TABLES['q' + i] = { kind: 'four', seats: [{ x: x - 0.45, z: z - 0.9, ry: 0 }, { x: x - 0.45, z: z + 0.9, ry: PI }, { x: x + 0.45, z: z - 0.9, ry: 0 }, { x: x + 0.45, z: z + 0.9, ry: PI }], stand: { x: x - 0.45, z: z + 2.0 } };
});

/* ================= 1층 → 2층 계단 (right corner, along the south wall) ================= */
export function railBetween(a, b, r, m) {
  const v = new THREE.Vector3().subVectors(b, a), len = v.length();
  const c = shade(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), m));
  c.position.copy(a).addScaledVector(v, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); scene.add(c); return c;
}
export const ST1 = { x0: 8.4, x1: 12.85, z0: 6.55, z1: 8.85 };
{
  const n = 12, w = (ST1.x1 - ST1.x0) / n, d = ST1.z1 - ST1.z0, zc = (ST1.z0 + ST1.z1) / 2;
  const stepM = mat('#c9925f'), noseM = mat('#a8775a'), postM = mat('#8a5a3c'), railM = brassM;
  for (let i = 0; i < n; i++) {
    const h = 0.3 * (i + 1), x = ST1.x0 + w * (i + 0.5);
    box(w, h, d, stepM, x, h / 2, zc); box(w + 0.02, 0.04, d + 0.04, noseM, x, h - 0.02, zc);
    if (i % 2 === 0) cyl(0.025, 0.025, 0.95, postM, x, h + 0.47, ST1.z0 + 0.07);
  }
  railBetween(new THREE.Vector3(ST1.x0, 1.25, ST1.z0 + 0.07), new THREE.Vector3(ST1.x1, 0.3 * n + 0.95, ST1.z0 + 0.07), 0.035, railM);
  addBoxCollider((ST1.x0 + ST1.x1) / 2, zc, (ST1.x1 - ST1.x0) / 2, d / 2);
}

