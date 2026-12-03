import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { mat } from '../core/helpers.js';
import { scene } from '../core/renderer.js';

/* ---------- floating hearts (ambience) ---------- */
const petalGeo = new THREE.SphereGeometry(0.05, 8, 6);
const petalMat = mat('#ffc2cf', { emissive: '#ff9fb8', emissiveIntensity: 0.3 });
export const petals = [];
for (let i = 0; i < 30; i++) {
  const p = new THREE.Mesh(petalGeo, petalMat);
  p.position.set(-12 + Math.random() * 24, Math.random() * 3.5, -8 + Math.random() * 16.5);
  p.userData.s = 0.15 + Math.random() * 0.3; p.userData.ph = Math.random() * 10; scene.add(p); petals.push(p);
}

