import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { addBoxCollider, addCollider, box, colliders, cyl, floor, makeLabel, mat, shade } from '../core/helpers.js';
import { camera, scene, sun } from '../core/renderer.js';
import { G } from '../core/state.js';
import { PI } from '../core/util.js';
import { TABLES, WALLFADE, WALL_H, railBetween, wall, wb, wm } from './floor1.js';
import { brassM, cup, metalM, pendant, rbox, steelM } from './furniture.js';
import { canvasTex, rnd } from './textures.js';

/* ================= 2층: walnut-veneer walls + polished concrete, booths along the window (도면 v2) ================= */
export const OX = 200;                                 // far enough that neither floor can see the other
const K2 = 1.3, WH = WALL_H / K2;              // everything on 2F is built at 1/1.3 and scaled up at the end → bigger furniture
const F2 = { x0: OX - 6.3, x1: OX + 6.3, z0: -8.2, z1: 5 };
G.floorNo = 1;
export const F1_LIGHTS = scene.children.filter(o => o.isPointLight);
export const hemi = scene.children.find(o => o.isHemisphereLight);
scene.add(sun.target);
Object.assign(WALLFADE, {
  f2n: { mats: [], sprites: [], test: () => G.floorNo === 2 && camera.position.z < F2.z0 + 0.4 },
  f2w: { mats: [], sprites: [], test: () => G.floorNo === 2 && camera.position.x < F2.x0 + 0.4 },
  f2e: { mats: [], sprites: [], test: () => G.floorNo === 2 && camera.position.x > F2.x1 - 0.4 },
  f2s: { mats: [], sprites: [], test: () => G.floorNo === 2 && camera.position.z > F2.z1 - 0.4 },
});
const concreteTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#6e665e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const r = rnd(30, 140); const rg = g.createRadialGradient(0, 0, 0, 0, 0, r); const c = Math.random() < .5 ? '255,250,244' : '70,62,56';
    rg.addColorStop(0, `rgba(${c},${rnd(.03, .08)})`); rg.addColorStop(1, `rgba(${c},0)`); g.save(); g.translate(rnd(0, w), rnd(0, h)); g.fillStyle = rg; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '40,34,30'},${rnd(.03, .1)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 2.5), rnd(1, 2.5)); }
  g.strokeStyle = 'rgba(60,52,46,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();   // saw-cut joints
}, [3, 3]);
const veneerTex = canvasTex(1024, 512, (g, w, h) => {
  const n = 4, pw = w / n;
  for (let i = 0; i < n; i++) {
    const hue = rnd(17, 22), sat = rnd(48, 58), l = rnd(17, 22);
    const lg = g.createLinearGradient(i * pw, 0, (i + 1) * pw, 0); lg.addColorStop(0, `hsl(${hue},${sat}%,${l - 1.5}%)`); lg.addColorStop(.5, `hsl(${hue},${sat}%,${l + 1.5}%)`); lg.addColorStop(1, `hsl(${hue},${sat}%,${l - 1}%)`);
    g.fillStyle = lg; g.fillRect(i * pw, 0, pw, h);
    for (let k = 0; k < 46; k++) {
      g.strokeStyle = `rgba(${Math.random() < .5 ? '40,16,6' : '140,70,40'},${rnd(.06, .16)})`; g.lineWidth = rnd(.6, 2);
      const x = i * pw + rnd(4, pw - 4), a = rnd(4, 16), f = rnd(60, 160);
      g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y / f + k) * a * 0.4, y); g.stroke();
    }
    g.fillStyle = 'rgba(20,8,3,.65)'; g.fillRect(i * pw, 0, 2, h);
  }
}, [4, 1]);
const greenVelvet = mat('#33493a', { roughness: 0.95 }), greenVelvetLt = mat('#3c5643', { roughness: 0.95 });
const walnutM = mat('#43230f', { roughness: 0.55 }), walnutLtM = mat('#5a2f17', { roughness: 0.5 });
const plankTex = canvasTex(512, 512, (g, w, h) => {
  const n = 8, pw = w / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = `hsl(${rnd(18, 25)},${rnd(38, 48)}%,${rnd(22, 29)}%)`; g.fillRect(i * pw, 0, pw, h);
    g.globalAlpha = 0.15; g.strokeStyle = '#120804';
    for (let k = 0; k < 4; k++) { g.lineWidth = rnd(1, 2); g.beginPath(); const x = i * pw + rnd(6, pw - 6); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(-6, 6), h * .3, x + rnd(-6, 6), h * .7, x, h); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = 'rgba(10,5,2,.6)'; g.fillRect(i * pw, 0, 3, h);
  }
}, [8, 1]);
const dayTex = canvasTex(1024, 512, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7fbfee'); sky.addColorStop(0.6, '#cfe9f8'); sky.addColorStop(1, '#f3ecdc');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 7; i++) { const x = rnd(0, w), y = rnd(40, 200); for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + k * 28, y + rnd(-10, 10), rnd(20, 34), 0, 7); g.fill(); } }
  for (let i = 0; i < 16; i++) { const bw = rnd(50, 95), bh = rnd(110, 230); g.fillStyle = `hsl(${rnd(200, 220)},${rnd(10, 20)}%,${rnd(78, 86)}%)`; g.fillRect(i * 66 - 20, h - 100 - bh + 50, bw, bh); }
  for (let i = 0; i < 14; i++) {
    const bw = rnd(60, 110), bh = rnd(80, 200), x = i * 76 - 30, y = h - bh;
    g.fillStyle = `hsl(${rnd(20, 40)},${rnd(18, 30)}%,${rnd(80, 90)}%)`; g.fillRect(x, y, bw, bh);
    g.fillStyle = 'rgba(140,190,220,.55)';
    for (let yy = y + 12; yy < h - 10; yy += 18) for (let xx = x + 8; xx < x + bw - 8; xx += 14) g.fillRect(xx, yy, 7, 9);
  }
  for (let i = 0; i < 18; i++) { g.fillStyle = `hsl(${rnd(95, 135)},${rnd(28, 42)}%,${rnd(45, 60)}%)`; g.beginPath(); g.arc(rnd(0, w), h - rnd(10, 60), rnd(30, 60), 0, 7); g.fill(); }
}, null);

// stairwell opening (south-west corner) — the floor is laid around it
const BOOTH_X = [OX - 2.4, OX - 0.28, OX + 1.84, OX + 3.96];   // 창가 소파석 centres (backs almost touching)
export const ST2 = { x0: F2.x0 + 0.15, x1: OX - 2.8, z0: 2.6, z1: F2.z1 - 0.15 };
const f2Child0 = scene.children.length, f2Col0 = colliders.length;
function floorPiece(xa, za, xb, zb) { const t = concreteTex.clone(); t.needsUpdate = true; t.repeat.set((xb - xa) / 6, (zb - za) / 6); floor(xa, za, xb, zb, '#ffffff').material.map = t; }
floorPiece(F2.x0, F2.z0, F2.x1, ST2.z0);
floorPiece(ST2.x1, ST2.z0, F2.x1, F2.z1);
const g2 = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: '#2a1d17', toneMapped: false, fog: false })); g2.rotation.x = -PI / 2; g2.position.set(OX, -3.3, 0); scene.add(g2);
const vW = () => { const t = veneerTex.clone(); t.needsUpdate = true; return t; };
{ const t = vW(); t.repeat.set(3, 1); wall(F2.x0, (F2.z0 + F2.z1) / 2, 0.3, F2.z1 - F2.z0, WH, wm('f2w', '#ffffff', { map: t })); }
{ const t = vW(); t.repeat.set(4, 1); wall(OX, F2.z1, 12.9, 0.3, WH, wm('f2s', '#ffffff', { map: t })); }
box(12.6, 0.12, 0.04, wm('f2s', '#24120a'), OX, 0.06, F2.z1 - 0.17);
box(0.04, 0.12, F2.z1 - F2.z0, wm('f2w', '#24120a'), F2.x0 + 0.17, 0.06, (F2.z0 + F2.z1) / 2);
// north: full-width glass (daytime) with slim mullions
export const F2_LIGHTS = []; {
  const Z = F2.z0, gw = F2.x1 - F2.x0;
  const view = new THREE.Mesh(new THREE.PlaneGeometry(gw, WH), wb('f2n', { map: dayTex })); view.position.set(OX, WH / 2, Z - 0.12); scene.add(view);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(gw, WH), wm('f2n', '#cfe3f0', { opacity: 0.12, roughness: 0.05 })); glass.position.set(OX, WH / 2, Z - 0.02); scene.add(glass);
  const mullM = wm('f2n', '#1b1512', { roughness: 0.4, metalness: 0.5 });
  for (let i = 0; i <= 4; i++) box(0.12, WH, 0.12, mullM, F2.x0 + gw * i / 4, WH / 2, Z);   // 4 wide panes
  box(gw, 0.1, 0.12, mullM, OX, WH - 0.05, Z); box(gw, 0.28, 0.16, wm('f2n', '#2b1a10'), OX, 0.14, Z + 0.02);
  addBoxCollider(OX, Z, gw / 2, 0.2);
  const dl = new THREE.PointLight('#ffe2bc', 3.5, 8, 2); dl.position.set(OX, 1.9, Z + 1.6); scene.add(dl);
  F2_LIGHTS.push(dl);
}
// east: veneer wall (north part) + glass behind the window bar
{
  const WX = F2.x1, gz0 = -3.2, gz1 = F2.z1 - 0.15, gw = gz1 - gz0, gc = (gz0 + gz1) / 2;
  { const t = vW(); t.repeat.set(1.3, 1); wall(WX, (F2.z0 + gz0) / 2, 0.3, gz0 - F2.z0, WH, wm('f2e', '#ffffff', { map: t })); }
  const view = new THREE.Mesh(new THREE.PlaneGeometry(gw, WH), wb('f2e', { map: dayTex })); view.rotation.y = -PI / 2; view.position.set(WX + 0.12, WH / 2, gc); scene.add(view);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(gw, WH), wm('f2e', '#cfe3f0', { opacity: 0.12, roughness: 0.05 })); glass.rotation.y = -PI / 2; glass.position.set(WX + 0.02, WH / 2, gc); scene.add(glass);
  const mullM = wm('f2e', '#1b1512', { roughness: 0.4, metalness: 0.5 });
  for (const z of [gz0, gz0 + gw / 3, gz0 + gw * 2 / 3, gz1]) box(0.1, WH, 0.1, mullM, WX, WH / 2, z);
  box(0.12, 0.1, gw, mullM, WX, WH - 0.05, gc); box(0.16, 0.28, gw, wm('f2e', '#2b1a10'), WX - 0.02, 0.14, gc);
  addBoxCollider(WX, gc, 0.2, gw / 2);
  const dl = new THREE.PointLight('#ffe2bc', 2.5, 7, 2); dl.position.set(WX - 1.2, 1.9, 1.0); scene.add(dl); F2_LIGHTS.push(dl);
}
// window bar: long desk + 6 high stools (1인 창가석)
{
  const dx = F2.x1 - 0.55, dz0 = -2.6, dz1 = 4.55, dl = dz1 - dz0, dc = (dz0 + dz1) / 2;
  rbox(0.78, 0.07, dl, 0.02, walnutLtM, dx, 1.05, dc);
  box(0.06, 0.95, dl, '#3b2418', dx + 0.3, 0.5, dc);
  for (let z = dz0 + 0.4; z <= dz1; z += 2.4) box(0.5, 0.05, 0.05, metalM, dx + 0.05, 0.98, z);
  addBoxCollider(dx, dc, 0.42, dl / 2);
  const seats = [];
  [-1.9, -0.7, 0.5, 1.7, 2.9, 4.1].forEach((z, i) => {
    const sx = dx - 0.75;
    cyl(0.2, 0.22, 0.03, metalM, sx, 0.015, z); cyl(0.025, 0.025, 0.74, metalM, sx, 0.39, z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 20), metalM); ring.rotation.x = PI / 2; ring.position.set(sx, 0.3, z); scene.add(ring);
    cyl(0.2, 0.18, 0.07, greenVelvet, sx, 0.78, z);
    addBoxCollider(sx, z, 0.2, 0.2);
    seats.push({ x: sx, z, ry: PI / 2, y: 0.72 });
    if (i % 2 === 0) { cyl(0.06, 0.08, 0.02, brassM, dx + 0.15, 1.095, z + 0.5); cyl(0.008, 0.008, 0.35, brassM, dx + 0.15, 1.27, z + 0.5); cyl(0.05, 0.13, 0.12, mat('#f6e2b8', { emissive: '#ffcf80', emissiveIntensity: 0.8 }), dx + 0.15, 1.46, z + 0.5); }
  });
  cup(dx - 0.05, -1.3, '#ffffff', 1.085); cup(dx + 0.05, 2.3, '#f0e6dc', 1.085);
  box(0.24, 0.04, 0.32, '#8a3a2a', dx + 0.05, 1.105, 1.1); box(0.22, 0.03, 0.3, '#2f4a3a', dx + 0.05, 1.14, 1.12);
  for (const z of [-1.3, 1.1, 3.5]) { pendant(dx - 0.3, z, 2.3, '#1b1512'); const l = new THREE.PointLight('#ffbf7a', 4, 6, 2); l.position.set(dx - 0.4, 2.0, z); scene.add(l); F2_LIGHTS.push(l); }
  TABLES.w0 = { kind: 'bar', f2: true, seats, stand: { x: dx - 2, z: 1 } };
}
// 정면 창가 소파석: 3 booths (sofa | table | sofa), tall backs + a veneer partition between booths
{
  const zc = F2.z0 + 0.95, Ls = 1.6;
  BOOTH_X.forEach((gx, bi) => {   // backs almost touching
    rbox(0.72, 0.06, 1.4, 0.02, walnutLtM, gx, 0.74, zc);
    for (const dz of [-0.42, 0.42]) { cyl(0.03, 0.03, 0.7, steelM, gx, 0.36, zc + dz); cyl(0.17, 0.19, 0.025, steelM, gx, 0.012, zc + dz); }
    addBoxCollider(gx, zc, 0.36, 0.7);
    cup(gx - 0.1, zc - 0.3, '#ffffff', 0.77); cup(gx + 0.12, zc + 0.35, '#f0e6dc', 0.77);
    const seats = [];
    for (const s of [-1, 1]) {
      const sx = gx + s * 0.73;
      box(0.55, 0.2, Ls, walnutM, sx, 0.1, zc);                                    // wood base
      rbox(0.5, 0.13, Ls - 0.04, 0.05, greenVelvet, sx - s * 0.02, 0.265, zc);     // seat cushion
      rbox(0.14, 0.62, Ls - 0.06, 0.06, greenVelvetLt, sx + s * 0.2, 0.66, zc);    // back cushion
      box(0.06, 1.35, Ls + 0.04, walnutM, sx + s * 0.3, 0.675, zc);                // tall wood back = seat divider
      box(0.12, 0.04, Ls + 0.06, walnutLtM, sx + s * 0.29, 1.37, zc);
      addBoxCollider(sx, zc, 0.32, Ls / 2 + 0.02);
      for (const dz of [-0.4, 0.4]) seats.push({ x: sx - s * 0.04, z: zc + dz, ry: s < 0 ? PI / 2 : -PI / 2, y: 0.33, out: { x: sx, z: zc + Ls / 2 + 0.55 } });
    }
    pendant(gx, zc, 2.25, '#1b1512');
    const l = new THREE.PointLight('#ffb36a', 4.5, 5, 2); l.position.set(gx, 1.9, zc + 0.2); scene.add(l); F2_LIGHTS.push(l);
    TABLES['s' + bi] = { kind: 'sofa', f2: true, reach: 1.65, seats, stand: { x: gx, z: zc + 1.4 } };
  });
}
// 벽쪽 4인석 ×2: walnut table, green upholstered chairs with wood arms + chrome legs
function greenChair(x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  for (const [a, b] of [[-0.19, -0.17], [0.19, -0.17], [-0.19, 0.18], [0.19, 0.18]]) { const l = cyl(0.012, 0.012, 0.44, steelM, a, 0.22, b, g); l.rotation.z = -a * 0.15; }
  box(0.46, 0.04, 0.44, walnutM, 0, 0.42, 0, g);
  rbox(0.44, 0.08, 0.42, 0.03, greenVelvet, 0, 0.47, 0.01, g);
  const bk = rbox(0.44, 0.3, 0.07, 0.03, greenVelvetLt, 0, 0.74, -0.2, g); bk.rotation.x = -0.12;
  box(0.46, 0.05, 0.05, walnutM, 0, 0.9, -0.23, g);
  for (const sx of [-1, 1]) { box(0.04, 0.035, 0.42, walnutM, sx * 0.25, 0.62, -0.01, g); cyl(0.01, 0.01, 0.2, steelM, sx * 0.25, 0.52, 0.16, g); cyl(0.01, 0.01, 0.38, steelM, sx * 0.25, 0.61, -0.22, g); }
  addBoxCollider(x, z, 0.26, 0.26);
}
[-4.2, -1.2].forEach((tz, qi) => {
  const tx = F2.x0 + 1.3;
  rbox(1.2, 0.06, 0.72, 0.02, walnutLtM, tx, 0.74, tz);
  for (const dx of [-0.42, 0.42]) { cyl(0.03, 0.03, 0.7, steelM, tx + dx, 0.36, tz); cyl(0.16, 0.18, 0.025, steelM, tx + dx, 0.012, tz); }
  addBoxCollider(tx, tz, 0.6, 0.36);
  cup(tx - 0.2, tz + 0.1, '#ffffff', 0.77);
  const seats = [];
  for (const dx of [-0.3, 0.3]) for (const [dz, ry] of [[-0.72, 0], [0.72, PI]]) { greenChair(tx + dx, tz + dz, ry); seats.push({ x: tx + dx, z: tz + dz, ry, y: 0.45 }); }
  const sc = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, PI), wb('f2w', { color: '#ffd59a' })); sc.rotation.y = PI / 2; sc.position.set(F2.x0 + 0.17, 2.1, tz); scene.add(sc);
  const l = new THREE.PointLight('#ffb766', 4, 6, 2); l.position.set(F2.x0 + 1.1, 2.0, tz); scene.add(l); F2_LIGHTS.push(l);
  TABLES['q2_' + qi] = { kind: 'quad', f2: true, seats, stand: { x: tx + 1.2, z: tz } };
});
export let massageSign = null;
// 안마의자 존: two massage chairs facing the window, left of the sofa booths
{
  const leather = mat('#2a2421', { roughness: 0.5 }), shell = mat('#3a302b', { roughness: 0.45 }), cream = mat('#e9dcc8', { roughness: 0.8 }), gold = mat('#c9a36a', { roughness: 0.35, metalness: 0.6 });
  function massageChair(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    rbox(0.8, 0.26, 1.0, 0.08, shell, 0, 0.13, -0.05, g);                                  // base
    rbox(0.6, 0.14, 0.6, 0.06, cream, 0, 0.42, 0.04, g);                                   // seat
    for (const s of [-1, 1]) {
      rbox(0.17, 0.46, 0.86, 0.08, leather, s * 0.39, 0.5, -0.02, g);                       // big padded arms
      box(0.02, 0.05, 0.7, gold, s * 0.48, 0.6, -0.02, g);
      rbox(0.13, 0.08, 0.5, 0.04, cream, s * 0.39, 0.75, 0.05, g);
    }
    const back = new THREE.Group(); back.position.set(0, 0.45, -0.28); back.rotation.x = -0.32; g.add(back);
    rbox(0.78, 1.15, 0.14, 0.1, shell, 0, 0.58, -0.08, back);                              // back shell
    rbox(0.58, 0.9, 0.16, 0.08, cream, 0, 0.5, 0.03, back);                                // back cushion
    for (let i = 0; i < 4; i++) box(0.5, 0.012, 0.02, mat('#cfc1ac'), 0, 0.2 + i * 0.2, 0.12, back);
    rbox(0.5, 0.24, 0.2, 0.08, cream, 0, 1.08, 0.04, back);                                // headrest
    for (const s of [-1, 1]) rbox(0.12, 0.5, 0.26, 0.06, leather, s * 0.36, 0.95, 0.02, back);  // head wings
    const leg = rbox(0.48, 0.5, 0.16, 0.06, leather, 0, 0.26, 0.45, g); leg.rotation.x = 0.45;  // leg rest
    box(0.08, 0.02, 0.12, '#1b1b1b', 0.39, 0.74, 0.22, g);                                 // remote
    addCollider(g);
    const fx = Math.sin(ry), fz = Math.cos(ry);
    return { x: x + fx * 0.05, z: z + fz * 0.05, ry, y: 0.45, out: { x: x - fx * 1.05, z: z - fz * 1.05 } };
  }
  const mz = F2.z0 + 0.95, seats = [massageChair(OX - 5.35, mz, PI), massageChair(OX - 4.15, mz, PI)];
  cyl(0.16, 0.16, 0.5, walnutM, OX - 4.75, 0.25, mz - 0.1); addBoxCollider(OX - 4.75, mz - 0.1, 0.17, 0.17);
  cyl(0.05, 0.07, 0.03, brassM, OX - 4.75, 0.515, mz - 0.1); cyl(0.006, 0.006, 0.22, brassM, OX - 4.75, 0.63, mz - 0.1);
  cyl(0.05, 0.11, 0.1, mat('#f6e2b8', { emissive: '#ffcf80', emissiveIntensity: 0.8 }), OX - 4.75, 0.77, mz - 0.1);
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.9), mat('#5a3a2a')); rg.rotation.x = -PI / 2; rg.position.set(OX - 4.75, 0.008, mz + 0.15); rg.receiveShadow = true; scene.add(rg);
  const ml = new THREE.PointLight('#ffb36a', 3.5, 5, 2); ml.position.set(OX - 4.75, 1.9, mz + 0.4); scene.add(ml); F2_LIGHTS.push(ml);
  const sg = makeLabel('💆 안마의자', { size: 30, bg: 'rgba(40,24,16,.85)', color: '#f6e2b8' }); sg.position.set(OX - 4.75, 1.75, mz + 0.9); scene.add(sg); massageSign = sg;
  TABLES.m0 = { kind: 'massage', f2: true, reach: 1.7, seats, stand: { x: OX - 4.75, z: mz + 1.2 } };
}
// 인테리어 책장: walnut cubbies with warm backlight (like the reference photo)
{
  const x0 = OX + 2.9, x1 = F2.x1 - 0.15, bxc = (x0 + x1) / 2, bw = x1 - x0, bz = -4.5, H = 2.45, D = 0.38;
  const cab = walnutM;
  box(bw, H, 0.05, cab, bxc, H / 2, bz - D / 2);                                    // back
  for (let i = 0; i <= 4; i++) box(0.04, H, D, cab, x0 + bw * i / 4, H / 2, bz);    // verticals
  box(bw, 0.8, D, walnutM, bxc, 0.4, bz);                                           // closed cabinet below
  for (let i = 0; i < 4; i++) box(bw / 4 - 0.04, 0.72, 0.02, walnutLtM, x0 + bw * (i + 0.5) / 4, 0.42, bz + D / 2 + 0.01);
  const rows = [0.8, 1.35, 1.9, H];
  for (const y of rows) box(bw, 0.04, D, cab, bxc, y, bz);
  const glowM = new THREE.MeshBasicMaterial({ color: '#f2a95c', toneMapped: false });
  for (let r = 1; r < 3; r++) for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(bw / 4 - 0.06, rows[r + 1] - rows[r] - 0.05), glowM); p.position.set(x0 + bw * (i + 0.5) / 4, (rows[r] + rows[r + 1]) / 2, bz - D / 2 + 0.03); scene.add(p);
  }
  const items = [['book', 0, 0], ['cup', 1, 1], ['book', 2, 0], ['pot', 3, 2], ['jar', 1, 2], ['book', 3, 1]];
  for (const [k, ci, ri] of items) {
    const x = x0 + bw * (ci + 0.5) / 4, y = rows[ri];
    if (k === 'book') { box(0.28, 0.2, 0.05, '#e8dcc6', x, y + 0.12, bz); box(0.26, 0.04, 0.2, '#2f4a3a', x, y + 0.04, bz); }
    else if (k === 'cup') cup(x, bz, '#ffffff', y + 0.02);
    else if (k === 'pot') { cyl(0.08, 0.07, 0.12, '#d9a37a', x - 0.06, y + 0.08, bz); cyl(0.08, 0.07, 0.12, '#d9a37a', x - 0.06, y + 0.2, bz); }
    else { cyl(0.05, 0.06, 0.16, steelM, x, y + 0.1, bz); cyl(0.02, 0.03, 0.05, steelM, x + 0.06, y + 0.13, bz); }
  }
  addBoxCollider(bxc, bz, bw / 2, D / 2 + 0.05);
  const bl = new THREE.PointLight('#ffb766', 4, 5, 2); bl.position.set(bxc, 1.7, bz + 0.9); scene.add(bl); F2_LIGHTS.push(bl);
}
// 8인 단체석: live-edge slab table, black metal legs, black bentwood + leather tub chairs, industrial cage pendants
{
  const tx = OX - 0.2, tz = -1.6, L = 4.0;
  const blackM = mat('#1c1c1e', { roughness: 0.45, metalness: 0.55 }), leatherBlk = mat('#1f1d1f', { roughness: 0.55 });
  const slabTex = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#7e4426'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${rnd(90, 130)},${rnd(40, 60)},${rnd(20, 35)},${rnd(.15, .45)})`; g.lineWidth = rnd(1, 4);
      const y = rnd(0, h); g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x / rnd(80, 200) + i) * rnd(2, 10));
      g.stroke();
    }
    for (let i = 0; i < 4; i++) { const x = rnd(80, w - 80), y = rnd(40, h - 40); g.strokeStyle = 'rgba(90,40,20,.5)'; for (let r = 4; r < 26; r += 5) { g.beginPath(); g.ellipse(x, y, r * 2.2, r, 0, 0, 7); g.stroke(); } }
  }, null);
  slabTex.wrapS = slabTex.wrapT = THREE.RepeatWrapping; slabTex.repeat.set(1 / L, 1 / 1.3); slabTex.offset.set(0.5, 0.5);
  // live (wavy) long edges
  const sh = new THREE.Shape(), N = 24, edge = (x, s) => 0.56 + Math.sin(x * 2.1 + s) * 0.05 + Math.sin(x * 5.3 + s * 2) * 0.025;
  sh.moveTo(-L / 2, -edge(-L / 2, 1));
  for (let i = 0; i <= N; i++) { const x = -L / 2 + L * i / N; sh.lineTo(x, -edge(x, 1)); }
  for (let i = N; i >= 0; i--) { const x = -L / 2 + L * i / N; sh.lineTo(x, edge(x, 4)); }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
  geo.rotateX(-PI / 2);
  const slab = shade(new THREE.Mesh(geo, [mat('#ffffff', { map: slabTex, roughness: 0.55 }), mat('#8a4a28', { roughness: 0.8 })]));
  slab.position.set(tx, 0.69, tz); scene.add(slab);
  for (const sx of [-1, 1]) {                            // trapezoid black metal legs
    const x = tx + sx * 1.5;
    for (const sz of [-1, 1]) railBetween(new THREE.Vector3(x, 0.69, tz + sz * 0.38), new THREE.Vector3(x + sx * 0.12, 0.0, tz + sz * 0.46), 0.02, blackM);
    box(0.05, 0.05, 0.8, blackM, x, 0.665, tz); box(0.05, 0.03, 0.96, blackM, x + sx * 0.12, 0.015, tz);
  }
  railBetween(new THREE.Vector3(tx - 1.5, 0.25, tz), new THREE.Vector3(tx + 1.5, 0.25, tz), 0.015, blackM);
  addBoxCollider(tx, tz, 2.0, 0.62);
  function bentwood(g) {                                // black bentwood cafe chair
    for (const [a, b] of [[-0.16, -0.14], [0.16, -0.14], [-0.17, 0.16], [0.17, 0.16]]) { const l = cyl(0.014, 0.012, 0.46, blackM, a, 0.23, b, g); l.rotation.z = -a * 0.25; l.rotation.x = b * 0.2; }
    cyl(0.22, 0.22, 0.04, blackM, 0, 0.46, 0, g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 24), blackM); ring.rotation.x = PI / 2; ring.position.y = 0.2; g.add(ring);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 24, PI), blackM); hoop.position.set(0, 0.62, -0.18); g.add(hoop);
    for (const sx of [-1, 1]) cyl(0.012, 0.012, 0.16, blackM, sx * 0.19, 0.54, -0.18, g);
    for (const x of [-0.08, 0, 0.08]) cyl(0.008, 0.008, 0.2, blackM, x, 0.58, -0.18, g);
  }
  function tub(g) {                                     // black leather tub chair on thin legs
    for (const [a, b] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) { const l = cyl(0.012, 0.012, 0.42, blackM, a, 0.21, b, g); l.rotation.z = -a * 0.3; l.rotation.x = b * 0.3; }
    rbox(0.5, 0.09, 0.48, 0.04, leatherBlk, 0, 0.46, 0.01, g);
    const back = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.34, 24, 1, true, PI * 0.55, PI * 0.9), mat('#1f1d1f', { roughness: 0.55, side: THREE.DoubleSide })));
    back.position.set(0, 0.66, 0.02); g.add(back);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 8, 24, PI * 0.9), leatherBlk); rim.rotation.set(PI / 2, 0, PI * 1.05); rim.position.set(0, 0.83, 0.02); g.add(rim);
  }
  const seats = [];
  for (const dxo of [-1.5, -0.5, 0.5, 1.5]) for (const [sz, ry] of [[-0.95, 0], [0.95, PI]]) {
    const x = tx + dxo, z = tz + sz, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    (ry === 0 ? tub : bentwood)(g);
    addBoxCollider(x, z, 0.26, 0.26);
    seats.push({ x, z, ry, y: 0.4 });
  }
  for (const [x, z] of [[tx - 1.2, tz + 0.1], [tx + 0.9, tz - 0.15]]) cup(x, z, '#ffffff', 0.795);
  // industrial wire-cage pendants
  for (const px of [-1.3, 0, 1.3]) {
    const x = tx + px, y = 2.2;
    cyl(0.006, 0.006, WH - y - 0.3, '#111', x, (WH + y + 0.3) / 2, tz);
    cyl(0.05, 0.07, 0.06, blackM, x, y + 0.3, tz);
    for (const [r, yy] of [[0.16, y + 0.24], [0.2, y], [0.13, y - 0.24]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 4, 24), blackM); ring.rotation.x = PI / 2; ring.position.set(x, yy, tz); scene.add(ring); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; railBetween(new THREE.Vector3(x + Math.cos(a) * 0.16, y + 0.24, tz + Math.sin(a) * 0.16), new THREE.Vector3(x + Math.cos(a) * 0.2, y, tz + Math.sin(a) * 0.2), 0.005, blackM); railBetween(new THREE.Vector3(x + Math.cos(a) * 0.2, y, tz + Math.sin(a) * 0.2), new THREE.Vector3(x + Math.cos(a) * 0.13, y - 0.24, tz + Math.sin(a) * 0.13), 0.005, blackM); }
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffe0a0' })); bulb.scale.y = 1.25; bulb.position.set(x, y, tz); scene.add(bulb);
  }
  const cl = new THREE.PointLight('#ffc27a', 14, 10, 2); cl.position.set(tx, 1.9, tz); scene.add(cl); F2_LIGHTS.push(cl);
  TABLES.e0 = { kind: 'eight', f2: true, seats, stand: { x: tx, z: tz + 2.2 } };
}
// 3D stairwell going down to 1층, railing, and the cup return station beside it
{
  const { x0, x1, z0, z1 } = ST2, n = 10, w = (x1 - x0) / n, d = z1 - z0, zc = (z0 + z1) / 2, DEEP = 3.2;
  const stepM = mat('#6b4329'), noseM = mat('#a8775a'), wellM = mat('#ffffff', { map: veneerTex });
  for (let i = 0; i < n; i++) {
    const top = -0.24 * (i + 1), x = x1 - w * (i + 0.5), h = DEEP + top;
    box(w, h, d, stepM, x, -DEEP + h / 2, zc); box(w + 0.01, 0.035, d, noseM, x + w / 2 - 0.02, top - 0.015, zc);
  }
  box(x1 - x0, DEEP, 0.12, wellM, (x0 + x1) / 2, -DEEP / 2, z0 - 0.06);       // well walls
  box(x1 - x0, DEEP, 0.12, wellM, (x0 + x1) / 2, -DEEP / 2, z1 + 0.06);
  box(0.12, DEEP, d, wellM, x0 - 0.06, -DEEP / 2, zc);
  box(0.12, DEEP, d, wellM, x1 + 0.06, -DEEP / 2 - 0.02, zc).scale.y = 0.995;
  box(x1 - x0 + 0.1, 0.05, 0.14, noseM, (x0 + x1) / 2, 0.0, z0 - 0.02);       // floor edge trim
  const postM = mat('#2a170e'), railM = brassM;
  for (let x = x0 + 0.1; x <= x1 + 0.01; x += 0.45) cyl(0.022, 0.022, 1.0, postM, x, 0.5, z0);
  railBetween(new THREE.Vector3(x0, 1.0, z0), new THREE.Vector3(x1, 1.0, z0), 0.035, railM);
  for (let z = z0; z <= z0 + 0.9; z += 0.45) cyl(0.022, 0.022, 1.0, postM, x1, 0.5, z);
  railBetween(new THREE.Vector3(x1, 1.0, z0), new THREE.Vector3(x1, 1.0, z0 + 0.9), 0.035, railM);
  railBetween(new THREE.Vector3(x1 - 0.1, 0.9, z1 - 0.12), new THREE.Vector3(x0 + 0.2, 0.9 - 0.24 * n, z1 - 0.12), 0.03, railM);   // handrail down the stairs
  box(F2.x1 - F2.x0 + 0.3, DEEP + 0.2, 0.1, new THREE.MeshBasicMaterial({ color: '#2a1d17', toneMapped: false, fog: false }), OX, -(DEEP + 0.2) / 2, F2.z1 + 0.2).castShadow = false;   // hide what's under the floor
  addBoxCollider((x0 + x1) / 2, zc, (x1 - x0) / 2, d / 2);
  // 음료 반납대 (model only)
  const rx = OX - 4.4, rz = z0 - 0.5;
  rbox(1.7, 0.95, 0.55, 0.03, '#3b2418', rx, 0.475, rz); rbox(1.76, 0.05, 0.6, 0.02, '#6b4329', rx, 0.97, rz);
  for (let i = 0; i < 3; i++) box(0.5, 0.012, 0.42, metalM, rx - 0.55 + i * 0.55, 0.62, rz + 0.04);
  box(1.5, 0.03, 0.4, steelM, rx, 1.01, rz); for (let i = 0; i < 5; i++) box(0.02, 0.06, 0.4, steelM, rx - 0.6 + i * 0.3, 1.05, rz);
  cup(rx - 0.45, rz, '#ffffff', 1.03); cup(rx + 0.1, rz + 0.05, '#e8dcc6', 1.03); cyl(0.05, 0.04, 0.14, mat('#ffffff', { transparent: true, opacity: 0.35 }), rx + 0.5, 1.1, rz);
  addBoxCollider(rx, rz, 0.88, 0.3);
  const rs = makeLabel('RETURN · 다 마신 컵은 여기에', { size: 30, bg: 'rgba(40,24,16,.9)', color: '#f6e2b8' }); rs.position.set(rx, 1.55, rz); scene.add(rs);
}
// scale the whole 2층 up (room keeps ~18×13, furniture ends up 1.3× bigger relative to the characters)
{
  const K = K2, sx = x => OX + (x - OX) * K;
  for (let i = f2Child0; i < scene.children.length; i++) {
    const o = scene.children[i];
    o.position.set(sx(o.position.x), o.position.y * K, o.position.z * K);
    if (!o.isSprite) o.scale.multiplyScalar(K);
    if (o.isPointLight) { o.distance *= K; o.intensity *= K * K; }
  }
  for (let i = f2Col0; i < colliders.length; i++) { const c = colliders[i]; c.minX = sx(c.minX); c.maxX = sx(c.maxX); c.minZ *= K; c.maxZ *= K; }
  for (const t of Object.values(TABLES).filter(t => t.f2)) { for (const st of t.seats) { st.x = sx(st.x); st.z *= K; st.y *= K; if (st.out) { st.out.x = sx(st.out.x); st.out.z *= K; } } t.stand.x = sx(t.stand.x); t.stand.z *= K; }
  for (const o of [F2, ST2]) { o.x0 = sx(o.x0); o.x1 = sx(o.x1); o.z0 *= K; o.z1 *= K; }
}
F2_LIGHTS.forEach(l => (l.visible = false));

export const SEATS = [];
for (const [id, t] of Object.entries(TABLES)) { t.id = id; t.seats.forEach((s, i) => { s.idx = i; s.table = t; s.occ = null; SEATS.push(s); }); }
export const oppositeOf = s => s.table.seats[s.idx ^ 1];          // 0↔1, 2↔3
export function approachOf(s) {                                    // where you stand to sit / after standing up
  if (s.out) return s.out;
  if (s.table.kind === 'booth') return { x: s.x + 1.8, z: s.z };
  return { x: s.x - Math.sin(s.ry) * 1.1, z: s.z - Math.cos(s.ry) * 1.1 };
}

