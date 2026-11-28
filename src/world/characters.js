import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { makeLabel, mat, shade } from '../core/helpers.js';
import { camera, scene } from '../core/renderer.js';
import { PI } from '../core/util.js';
import { makeTopicPill } from '../game/npcs.js';

/* ================= characters ================= */
const haloMat = mat('#ffd54a', { emissive: '#ffc21a', emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.3 });
const wingMat = mat('#ffffff', { emissive: '#fff4e0', emissiveIntensity: 0.35, roughness: 0.6, side: THREE.DoubleSide });
const wingShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.25, 0.45, 0.8, 0.75, 1.15, 0.6);
  s.bezierCurveTo(1.0, 0.45, 1.05, 0.32, 0.9, 0.22);
  s.bezierCurveTo(0.95, 0.1, 0.8, 0.02, 0.68, 0.04);
  s.bezierCurveTo(0.66, -0.08, 0.5, -0.12, 0.4, -0.05);
  s.bezierCurveTo(0.3, -0.15, 0.12, -0.1, 0, 0);
  return s;
})();
const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 20 });

const _q = new THREE.Quaternion(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
const THOUGHT_POS = { x: 0.72, y: 1.62 };
const thoughtM = mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.5, side: THREE.DoubleSide });
const thoughtDotM = mat('#b49aa6', { roughness: 0.4 });
const thoughtEdgeM = new THREE.MeshBasicMaterial({ color: '#c9b3bf', side: THREE.DoubleSide });
const unitSphere = new THREE.SphereGeometry(1, 20, 14);
function makeThought() {
  const g = new THREE.Group();
  const blob = (x, y, r, m = thoughtM, z = 0, flat = 0.55) => { const s = new THREE.Mesh(unitSphere, m); s.scale.set(r, r, r * flat); s.position.set(x, y, z); g.add(s); return s; };
  const shape = [[0, 0.02, 0.15], [-0.14, -0.01, 0.11], [0.14, -0.01, 0.11], [-0.07, 0.09, 0.11], [0.07, 0.1, 0.12], [0, -0.06, 0.12], [-0.13, -0.17, 0.045], [-0.19, -0.25, 0.026]];
  for (const [x, y, r] of shape) blob(x, y, r + 0.018, thoughtEdgeM, -0.03);        // soft outline behind, like the 💭 emoji
  for (const [x, y, r] of shape) blob(x, y, r);
  g.scale.setScalar(1.45);
  return g;
}
export function makeCharacter(color, hair) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); g.add(inner);
  const bodyM = mat(color), hairM = mat(hair);
  const body = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.35, 6, 16), bodyM)); body.position.y = 0.55; inner.add(body);
  const head = shade(new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 20), mat('#ffe6d6'))); head.position.y = 1.25; inner.add(head);
  const cap = shade(new THREE.Mesh(new THREE.SphereGeometry(0.425, 28, 20, 0, PI * 2, 0, PI * 0.42), hairM));
  cap.position.y = 1.27; cap.rotation.x = -0.25; inner.add(cap);
  const eyeM = mat('#3b2a33', { roughness: 0.3 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), eyeM); e.position.set(0.14 * s, 1.24, 0.37); inner.add(e);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), mat('#ffaec2')); b.scale.set(1, 0.6, 0.3); b.position.set(0.24 * s, 1.13, 0.33); inner.add(b);
  }
  g.userData = { inner, bodyM, hairM, phase: Math.random() * 10 };
  scene.add(g);
  return g;
}
// decor: { name, level (number|null), anon, isMe, halo, wings, bubble }
export function decorate(ch, d) {
  const u = ch.userData;
  for (const k of ['label', 'halo', 'wingL', 'wingR', 'bubble', 'thought', 'topic']) if (u[k]) { u[k].parent.remove(u[k]); u[k] = null; }
  if (d.halo) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 12, 40), haloMat);
    h.rotation.x = PI / 2; h.position.y = 1.88; u.inner.add(h); u.halo = h;
  }
  if (d.wings) {
    for (const s of [1, -1]) {
      const w = new THREE.Mesh(wingGeo, wingMat); w.castShadow = true;
      w.scale.set(0.62 * s, 0.62, 0.62); w.position.set(0.1 * s, 0.85, -0.3);
      u.inner.add(w); u[s > 0 ? 'wingR' : 'wingL'] = w;
    }
  }
  let label;
  if (d.anon) label = makeLabel('해방이', { bg: d.isMe ? '#8b78e6' : '#efe9ff', color: d.isMe ? '#fff' : '#6a55c9' });
  else label = makeLabel(d.name, {
    bg: d.isMe ? '#ff6f91' : 'rgba(255,255,255,.95)', color: d.isMe ? '#fff' : '#5a4552',
    badge: d.level != null ? { text: `Lv.${d.level}`, bg: d.isMe ? '#fff1c2' : '#fff1c2', color: '#a07000' } : null
  });
  label.position.y = d.halo ? 2.32 : 2.05; ch.add(label); u.label = label;
  if (d.topic) {
    const tp = makeTopicPill(d.topic);
    tp.position.y = label.position.y + 0.36; ch.add(tp); u.topic = tp;
  }
  if (d.thought) {                       // 💭-shaped 3D bubble instead of a text balloon
    const th = makeThought(); th.position.set(THOUGHT_POS.x, THOUGHT_POS.y, 0); ch.add(th); u.thought = th;
  }
  if (d.bubble) {
    const b = makeLabel(d.bubble, { bg: '#ffffff', color: '#e0577f', size: 40 });
    b.position.y = label.position.y + 0.5; ch.add(b); u.bubble = b;
  }
}
export function setColors(ch, color, hair) { ch.userData.bodyM.color.set(color); ch.userData.hairM.color.set(hair); }
export function animateChar(ch, t, moving, dt) {
  const u = ch.userData, inner = u.inner;
  if (moving) {
    inner.position.y = Math.abs(Math.sin(t * 11)) * 0.12; inner.rotation.z = Math.sin(t * 11) * 0.07; inner.scale.y = 1;
  } else {
    inner.position.y += (0 - inner.position.y) * Math.min(1, dt * 10); inner.rotation.z *= 0.85;
    inner.scale.y = 1 + Math.sin(t * 2.2 + u.phase) * 0.018;
  }
  if (u.halo) { u.halo.position.y = 1.88 + Math.sin(t * 2.5 + u.phase) * 0.04; u.halo.rotation.z += dt * 0.8; }
  if (u.wingR) {
    const f = 0.45 + Math.sin(t * (moving ? 9 : 2.6) + u.phase) * (moving ? 0.35 : 0.18);
    u.wingR.rotation.set(0, f, 0.15); u.wingL.rotation.set(0, -f, -0.15);
  }
  if (u.bubble) u.bubble.position.y = u.label.position.y + 0.5 + Math.sin(t * 2 + u.phase) * 0.05;
  if (u.thought) {
    u.thought.position.y = THOUGHT_POS.y + Math.sin(t * 2 + u.phase) * 0.04;
    ch.getWorldQuaternion(_q); u.thought.quaternion.copy(_q.invert()).multiply(camera.quaternion);   // always faces the camera
    // point the little tail circles toward the head, whichever side of the head the bubble shows on screen
    u.thought.getWorldPosition(_v1).project(camera); ch.getWorldPosition(_v2); _v2.y += 1.25; _v2.project(camera);
    const s = Math.abs(u.thought.scale.x); u.thought.scale.x = _v1.x >= _v2.x ? s : -s;
  }
}

