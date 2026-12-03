import * as THREE from 'three';
import './util.js';   // waits for the fonts before anything draws text
import { scene } from './renderer.js';
import { PI } from './util.js';

/* ================= helpers ================= */
export const colliders = [];
export function addCollider(obj, pad = 0) {
  obj.updateWorldMatrix(true, true);   // parents too, or children of moved groups land at the origin
  const b = new THREE.Box3().setFromObject(obj);
  colliders.push({ minX: b.min.x - pad, maxX: b.max.x + pad, minZ: b.min.z - pad, maxZ: b.max.z + pad });
}
export const addBoxCollider = (x, z, hw, hd) => colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
export const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts });
export const shade = m => { m.castShadow = true; m.receiveShadow = true; return m; };
export function box(w, h, d, color, x, y, z, parent = scene) {
  const m = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? mat(color) : color));
  m.position.set(x, y, z); parent.add(m); return m;
}
export function cyl(rt, rb, h, color, x, y, z, parent = scene, seg = 24) {
  const m = shade(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === 'string' ? mat(color) : color));
  m.position.set(x, y, z); parent.add(m); return m;
}
export function sphere(r, color, x, y, z, parent = scene) {
  const m = shade(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), typeof color === 'string' ? mat(color) : color));
  m.position.set(x, y, z); parent.add(m); return m;
}
export function floor(x1, z1, x2, z2, color, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), mat(color));
  m.rotation.x = -PI / 2; m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.receiveShadow = true; scene.add(m); return m;
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function makeLabel(text, { bg = 'rgba(255,255,255,.93)', color = '#5a4552', size = 44, scale = 0.0058, badge = null } = {}) {
  const c = document.createElement('canvas'); const ctx = c.getContext('2d');
  const font = `${size}px DungGeunMo, "Arita Dotum", sans-serif`, bfont = `${size * 0.8}px DungGeunMo, sans-serif`;
  ctx.font = font; const tw = ctx.measureText(text).width;
  ctx.font = bfont; const bw = badge ? ctx.measureText(badge.text).width + size * 0.7 : 0;
  const pad = size * 0.5, gap = badge ? size * 0.3 : 0;
  c.width = Math.ceil(tw + pad * 2 + bw + gap); c.height = Math.ceil(size * 1.7);
  ctx.textBaseline = 'middle';
  roundRect(ctx, 2, 2, c.width - 4, c.height - 4, (c.height - 4) / 2); ctx.fillStyle = bg; ctx.fill();
  ctx.font = font; ctx.fillStyle = color; ctx.fillText(text, pad, c.height / 2 + size * 0.05);
  if (badge) {
    const bx = pad + tw + gap, bh = size * 1.05;
    roundRect(ctx, bx, (c.height - bh) / 2, bw, bh, bh / 2); ctx.fillStyle = badge.bg; ctx.fill();
    ctx.font = bfont; ctx.fillStyle = badge.color; ctx.fillText(badge.text, bx + size * 0.35, c.height / 2 + size * 0.05);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(c.width * scale, c.height * scale, 1); sp.renderOrder = 10; return sp;
}

