import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { chatEl } from '../chat/chat.js';
import { freeTick } from '../chat/freeChat.js';
import { camera, renderer, scene } from '../core/renderer.js';
import { G } from '../core/state.js';
import { $$, PI } from '../core/util.js';
import { checkDoor, checkStairs } from './flow.js';
import { drag, isTyping, joy, keys } from './input.js';
import { groups, npcs, tableCenter } from './npcs.js';
import { collides, player } from './player.js';
import { nearTable, updateTagVisibility } from './proximity.js';
import { CHATTING, shiftTick, sliding, tweens, updatePrompt } from './seating.js';
import { HELD_SCALE, MENU_MODELS } from '../order/menuModels.js';
import { checkCounter, checkReturn, handHolder, order, updateOrder, updatePuffs } from '../order/ordering.js';
import { animateChar } from '../world/characters.js';
import { WALLFADE, barista } from '../world/floor1.js';
import { massageSign, oppositeOf } from '../world/floor2.js';
import { petals } from '../world/hearts.js';
import { walkersTick } from '../net/walkers.js';

/* ================= camera & loop ================= */
// orbit camera: yaw is free (360°), pitch is clamped so the camera never dips to/below the floor
export const CAM_R = Math.hypot(10, 11), PITCH0 = Math.atan2(11, 10), PITCH_MIN = 0.45, PITCH_MAX = 1.5;   // ≈26°: camera stays above partitions and people
G.camPitch = PITCH0;
G.camYaw = 0; G.camZoom = 0.85; G.menuSpin = 0; G.menuDragged = false;
const look = new THREE.Vector3(), tmp = new THREE.Vector3(), camPos = new THREE.Vector3();
function camTargets(outPos, outLook) {
  const p = player.position;
  if (G.screen === 'menu') {
    const mobile = innerWidth <= 700;
    if (mobile) { outLook.set(p.x, 0.75, p.z); outPos.set(p.x, 2.0, p.z + 5.6); }
    else { outLook.set(p.x - 1.15, 1.05, p.z); outPos.set(p.x - 0.6, 1.9, p.z + 4.6); }
  } else if (G.seated && G.seated.relax) {
    const st = G.seated.seat, fx = Math.sin(st.ry), fz = Math.cos(st.ry);
    outLook.set(st.x + fx * 2.6, 2.0, st.z + fz * 2.6);
    outPos.set(st.x - fx * 3.4 - fz * 1.4, 3.1, st.z - fz * 3.4 + fx * 1.4);
  } else if (G.seated && !G.seated.casual) {
    const s0 = oppositeOf(G.seated.seat), s1 = G.seated.seat;
    const { x: cx, z: cz } = G.seated.table.kind === 'four' ? tableCenter(G.seated.table) : { x: (s0.x + s1.x) / 2, z: (s0.z + s1.z) / 2 };
    outLook.set(cx, 0.9, cz);
    if (G.seated.table.kind === 'booth') outPos.set(cx + 5.4, 4.8, cz + 2.1);   // view booth from its open side
    else outPos.set(cx + 1.2, 4.9, cz + 5.8);
    if (chatEl.classList.contains('show')) {
      const fx = outLook.x - outPos.x, fz = outLook.z - outPos.z, fl = Math.hypot(fx, fz);
      if (innerWidth > 700) { const rx = -fz / fl * 1.8, rz = fx / fl * 1.8; outLook.x += rx; outLook.z += rz; outPos.x += rx; outPos.z += rz; }
      else { outLook.x -= fx / fl * 2.4; outLook.z -= fz / fl * 2.4; }
    }
  } else {
    const r = CAM_R * G.camZoom, h = Math.cos(G.camPitch) * r;
    outLook.set(p.x, 0.8, p.z);
    outPos.set(p.x + Math.sin(G.camYaw) * h, Math.max(0.5, 0.8 + Math.sin(G.camPitch) * r), p.z + Math.cos(G.camYaw) * h);
  }
}
export function snapCamera() { camTargets(camPos, look); camera.position.copy(camPos); camera.lookAt(look); }
snapCamera();
export const lerpAngle = (a, b, k) => { const d = ((b - a + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI; return a + d * k; };
const SPEED = 4.3, clock = new THREE.Clock();

export function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  let ix = 0, iz = 0;
  const free = G.screen === 'cafe' && !G.transitioning && !sliding && !isTyping() && !$$('.modal').some(m => !m.classList.contains('hidden'));
  const canWalk = free && !G.seated;
  if (canWalk) {
    if (keys.KeyW || keys.ArrowUp) iz -= 1;
    if (keys.KeyS || keys.ArrowDown) iz += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    ix += joy.x; iz += joy.z;
  }
  let len = Math.hypot(ix, iz), moving = len > 0.15;
  if (moving) {
    if (len > 1) { ix /= len; iz /= len; }
    const c = Math.cos(G.camYaw), sn = Math.sin(G.camYaw);          // input is relative to the camera
    const rx = ix * c + iz * sn, rz = -ix * sn + iz * c; ix = rx; iz = rz;
    const p = player.position, dx = ix * SPEED * dt, dz = iz * SPEED * dt;
    if (!collides(p.x + dx, p.z)) p.x += dx;
    if (!collides(p.x, p.z + dz)) p.z += dz;
    player.rotation.y = lerpAngle(player.rotation.y, Math.atan2(ix, iz), 1 - Math.exp(-dt * 12));
  }
  if (G.screen === 'menu' && !G.transitioning) {
    if (!G.menuDragged) player.rotation.y = Math.sin(t * 0.6) * 0.5;
    else if (!drag) { player.rotation.y += G.menuSpin; G.menuSpin *= Math.pow(0.04, dt); }
  }
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.update(k);
    if (k >= 1) { tweens.splice(i, 1); tw.done(); }
  }
  if (!G.seated && (G.jumpV !== 0 || player.position.y > 0)) {
    player.position.y += G.jumpV * dt; G.jumpV -= 19 * dt;
    if (player.position.y <= 0) { player.position.y = 0; G.jumpV = 0; }
  }
  animateChar(player, t, moving && player.position.y <= 0.001, dt);
  if (massageSign) massageSign.visible = !(G.seated && G.seated.table.kind === 'massage');
  if (G.seated && G.seated.massage) {                                  // massage: little rhythmic shakes
    const pi = player.userData.inner;
    pi.position.y = Math.abs(Math.sin(t * 18)) * 0.025 + Math.sin(t * 47) * 0.006;
    pi.rotation.z = Math.sin(t * 9) * 0.035; pi.rotation.x = Math.sin(t * 13) * 0.02;
  } else player.userData.inner.rotation.x = 0;
  for (const n of npcs) {
    const u = n.ch.userData;
    if (u.drinkIdx != null && !u.drinkOn) { u.drinkOn = true; const h = handHolder(), it = MENU_MODELS[u.drinkIdx](); it.position.set(0, -0.05, 0.02); it.scale.setScalar(HELD_SCALE); h.add(it); u.inner.add(h); }
    animateChar(n.ch, t, false, dt);
  }
  if (order.state !== 'brewing') animateChar(barista, t, false, dt);
  const showTags = G.screen === 'cafe';
  updateTagVisibility(showTags);
  const meTag = showTags && !player.userData.rolling && !(G.seated && (CHATTING.includes(G.seated.mode) || G.seated.relax));
  if (player.userData.label) player.userData.label.visible = meTag;
  if (player.userData.bubble) player.userData.bubble.visible = meTag;
  if (player.userData.topic) player.userData.topic.visible = meTag;
  const fk = 1 - Math.exp(-dt * 8);
  for (const g of Object.values(WALLFADE)) {
    const faded = G.screen === 'cafe' && (!G.seated || G.seated.casual) && g.test();
    for (const m of g.mats) {
      const base = m.userData.base ?? 1, target = faded ? Math.min(base, 0.12) : base;
      m.opacity += (target - m.opacity) * fk; m.depthWrite = m.opacity > 0.9;
    }
    for (const m of g.sprites) m.opacity += ((faded ? 0.12 : 1) - m.opacity) * fk;
  }
  for (const g of Object.values(groups)) if (g.sign) {
    g.sign.visible = showTags && !(G.seated && G.seated.group === g && !G.seated.casual);
    if (g.sign.userData.topic) g.sign.userData.topic.visible = nearTable(g.table, 0.1);   // topic only up close
  }
  for (const p of petals) { p.position.y += p.userData.s * dt; p.position.x += Math.sin(t + p.userData.ph) * 0.003; if (p.position.y > 3.8) p.position.y = 0.2; }

  camTargets(tmp, camPos);   // tmp = target pos, camPos(reuse) = target look
  camera.position.lerp(tmp, 1 - Math.exp(-dt * 5));
  look.lerp(camPos, 1 - Math.exp(-dt * 6)); camera.lookAt(look);

  walkersTick(dt, t);
  updatePrompt(); checkDoor(); checkStairs(); checkCounter(); checkReturn(); freeTick(dt); shiftTick(); updateOrder(dt, t); updatePuffs(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
