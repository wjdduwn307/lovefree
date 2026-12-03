import * as THREE from 'three';
import './util.js';   // waits for the fonts before anything draws text
import { $ } from './util.js';

/* ================= renderer / scene ================= */
export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
$('#app').appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.background = new THREE.Color('#fbe9e2');
scene.fog = new THREE.Fog('#fbe9e2', 34, 75);
export const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 120);

scene.add(new THREE.HemisphereLight('#fff6ee', '#e3b8a8', 1.5));
export const sun = new THREE.DirectionalLight('#fff0dc', 2.1);
sun.position.set(8, 18, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 60 });
sun.shadow.bias = -0.0005;
scene.add(sun);

