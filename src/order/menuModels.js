import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { box, cyl, mat, sphere } from '../core/helpers.js';
import { PI } from '../core/util.js';
import { canvasTex, rnd } from '../world/textures.js';

/* ================= ordering at the barista ================= */
// 6 menu models, built to match the chalkboard menu one-to-one
const glassMat = () => { const m = mat('#ffffff', { transparent: true, opacity: 0.26, roughness: 0.05, depthWrite: false }); return m; };
const liquid = (c, o = 0.9) => mat(c, { transparent: true, opacity: o, roughness: 0.15 });
function ice(g, n, r, y0, y1) {
  const m = mat('#f2fbff', { transparent: true, opacity: 0.55, roughness: 0.05 });
  for (let i = 0; i < n; i++) { const c = box(0.04, 0.04, 0.04, m, rnd(-r, r), rnd(y0, y1), rnd(-r, r), g); c.rotation.set(rnd(0, 3), rnd(0, 3), 0); c.castShadow = false; }
}
function straw(g, color, h, x = 0.025) { const s = cyl(0.008, 0.008, h, color, x, h / 2 + 0.06, 0, g); s.rotation.z = -0.15; return s; }
function clearCup(g, rt, rb, h) { const c = cyl(rt, rb, h, glassMat(), 0, h / 2, 0, g); c.castShadow = false; c.renderOrder = 2; return c; }
const latteTex = canvasTex(128, 128, (g, w, h) => {
  const rg = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 64); rg.addColorStop(0, '#c99266'); rg.addColorStop(1, '#94603c');
  g.fillStyle = rg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff6ea'; g.beginPath();
  g.moveTo(64, 94); g.bezierCurveTo(30, 70, 34, 38, 52, 40); g.bezierCurveTo(60, 41, 63, 48, 64, 54);
  g.bezierCurveTo(65, 48, 68, 41, 76, 40); g.bezierCurveTo(94, 38, 98, 70, 64, 94); g.fill();
  g.strokeStyle = 'rgba(255,246,234,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke();
}, null);
export const MENU_MODELS = [
  function americano() {              // iced americano: clear cup, dark coffee, ice, black straw
    const g = new THREE.Group();
    clearCup(g, 0.075, 0.058, 0.26);
    cyl(0.069, 0.054, 0.21, liquid('#3a2015', 0.93), 0, 0.11, 0, g);
    ice(g, 6, 0.03, 0.17, 0.23); straw(g, '#222222', 0.34);
    return g;
  },
  function latte() {                  // hot latte: mug + heart latte art
    const g = new THREE.Group();
    cyl(0.08, 0.064, 0.15, '#ffffff', 0, 0.075, 0, g);
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 8, 16), mat('#ffffff')); hd.position.set(0.088, 0.085, 0); g.add(hd);
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.073, 32), mat('#ffffff', { map: latteTex, roughness: 0.6 }));
    top.rotation.x = -PI / 2; top.position.y = 0.143; g.add(top);
    return g;
  },
  function strawberryMatcha() {       // layered: matcha (top) / milk / strawberry (bottom) + strawberry on the rim
    const g = new THREE.Group();
    clearCup(g, 0.075, 0.058, 0.27);
    cyl(0.062, 0.055, 0.075, liquid('#f38aa5', 0.96), 0, 0.042, 0, g);
    cyl(0.067, 0.062, 0.07, liquid('#fff6ef', 0.96), 0, 0.115, 0, g);
    cyl(0.071, 0.067, 0.07, liquid('#7fa94a', 0.96), 0, 0.185, 0, g);
    ice(g, 4, 0.03, 0.2, 0.23);
    const sb = sphere(0.035, '#e0283f', 0.07, 0.275, 0, g); sb.scale.y = 1.25;
    cyl(0.001, 0.028, 0.02, '#4caf50', 0.07, 0.32, 0, g);
    straw(g, '#7fa94a', 0.36, -0.02);
    return g;
  },
  function earlGreyMilkTea() {        // milk tea with tapioca pearls and a wide straw
    const g = new THREE.Group();
    clearCup(g, 0.075, 0.058, 0.28);
    cyl(0.069, 0.054, 0.23, liquid('#c49a73', 0.95), 0, 0.12, 0, g);
    const pearlM = mat('#2b1a14', { roughness: 0.25 });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = 0.012 + (i % 3) * 0.014, y = 0.022 + Math.floor(i / 8) * 0.022;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), pearlM); p.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(p);
    }
    const st = cyl(0.014, 0.014, 0.38, '#3b2a33', 0.02, 0.25, 0, g); st.rotation.z = -0.12;
    return g;
  },
  function lemonade() {               // tall glass, yellow ade, ice, lemon slice, mint, striped straw
    const g = new THREE.Group();
    clearCup(g, 0.066, 0.056, 0.32);
    cyl(0.061, 0.052, 0.26, liquid('#ffe15a', 0.7), 0, 0.14, 0, g);
    ice(g, 7, 0.028, 0.08, 0.27);
    const sl = cyl(0.06, 0.06, 0.012, '#fff7c2', 0.07, 0.3, 0, g); sl.rotation.x = PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.008, 6, 24), mat('#ffd21f')); rim.position.set(0.07, 0.3, 0.007); g.add(rim);
    for (const s of [-1, 1]) { const l = sphere(1, '#4caf6a', -0.02 + s * 0.02, 0.33, s * 0.01, g); l.scale.set(0.028, 0.008, 0.016); l.rotation.y = s; }
    straw(g, '#ffd21f', 0.4, -0.015);
    return g;
  },
  function dubaiCookie() {            // chewy cookie broken in half: dark cocoa shell, pistachio-kataifi filling
    const g = new THREE.Group();
    cyl(0.14, 0.13, 0.012, '#ffffff', 0, 0.006, 0, g);
    const ds = { side: THREE.DoubleSide };
    const shellM = mat('#4a2a1c', { roughness: 0.75, ...ds }), crumbM = mat('#6b4030', { roughness: 0.9, ...ds });
    const fillM = mat('#9fc25e', { roughness: 0.85, ...ds }), strandM = mat('#cfe08e', { roughness: 0.9 });
    const R0 = 0.07, SQ = 0.92;          // ball-shaped cookie, a touch squashed
    for (const sd of [-1, 1]) {
      // each half: dome on the -x side, broken face at x = 0; opened like a book toward the viewer
      const half = new THREE.Group(); half.position.set(sd * 0.03, 0.012, 0); half.rotation.y = sd < 0 ? -0.6 : PI + 0.6; g.add(half);
      const ball = new THREE.Group(); ball.position.y = R0 * SQ; ball.scale.y = SQ; half.add(ball);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R0, 28, 20, -PI / 2, PI), shellM); dome.castShadow = true; ball.add(dome);   // half a ball
      const face = new THREE.Mesh(new THREE.CircleGeometry(R0, 32), crumbM); face.rotation.y = PI / 2; ball.add(face);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(R0 * 0.76, 32), fillM); fill.rotation.y = PI / 2; fill.position.x = 0.002; ball.add(fill);
      for (let k = 0; k < 10; k++) { const a = Math.random() * PI * 2, r = Math.random() * R0 * 0.6; const st = box(0.008, 0.004, 0.004, strandM, 0.004, Math.sin(a) * r, Math.cos(a) * r, ball); st.rotation.x = Math.random() * 3; st.castShadow = false; }
      for (let k = 0; k < 7; k++) { const a = Math.random() * PI, b = Math.random() * PI; const c = sphere(0.006, '#7a4a35', -Math.sin(a) * Math.sin(b) * R0, Math.cos(b) * R0, Math.cos(a) * Math.sin(b) * R0, ball); c.castShadow = false; }
    }
    return g;
  },
];
export const MODEL_SCALE = 1.8, HELD_SCALE = 1.55;
