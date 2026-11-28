import * as THREE from 'three';
import '../core/util.js';   // waits for the fonts before anything draws text
import { Ambience } from '../audio/ambience.js';
import { scene } from '../core/renderer.js';
import { G } from '../core/state.js';
import { $, $$, PI } from '../core/util.js';
import { MENU } from '../data/menu.js';
import { keys, resetJoy } from '../game/input.js';
import { player } from '../game/player.js';
import { tweens } from '../game/seating.js';
import { HELD_SCALE, MENU_MODELS, MODEL_SCALE } from './menuModels.js';
import { esc } from '../ui/menuScreen.js';
import { closeModal, openModal, toast } from '../ui/modals.js';
import { decorate } from '../world/characters.js';
import { CZ, barista } from '../world/floor1.js';
import { OX } from '../world/floor2.js';
import { canvasTex, rnd } from '../world/textures.js';

// smoke / steam puffs
const puffTex = canvasTex(64, 64, (g, w) => {
  const rg = g.createRadialGradient(32, 32, 2, 32, 32, 30); rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, w, w);
}, null);
const puffs = [];
function puff(x, y, z, s = 1) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#f4ece6', transparent: true, depthWrite: false, opacity: 0 }));
  sp.position.set(x + rnd(-0.1, 0.1), y, z + rnd(-0.06, 0.06)); sp.scale.setScalar(0.38 * s); sp.renderOrder = 5; scene.add(sp);
  puffs.push({ sp, life: 0, max: rnd(1.1, 1.8), vy: rnd(0.35, 0.6), vx: rnd(-0.12, 0.12), s });
}
export function updatePuffs(dt) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i]; p.life += dt; const k = p.life / p.max;
    p.sp.position.y += p.vy * dt; p.sp.position.x += p.vx * dt;
    p.sp.scale.setScalar((0.38 + k * 1.1) * p.s);
    p.sp.material.opacity = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.9;
    if (k >= 1) { scene.remove(p.sp); p.sp.material.dispose(); puffs.splice(i, 1); }
  }
}

const BREW_TIME = 4.6, MACHINE_X = -2.35, BARISTA_HOME = { x: 0, z: -7.95 };
export const order = { state: 'idle', idx: -1, t: 0, item: null, emit: 0 };
export let held = null, atCounter = false;
const inCounterZone = () => Math.abs(player.position.x) < 2.0 && player.position.z < -5.5;
function renderOrderList() {
  const list = $('#orderList'); list.innerHTML = '';
  MENU.forEach((m, i) => {
    const b = document.createElement('button'); b.className = 'menuItem';
    b.innerHTML = `<span class="mi">${m.emoji}</span><span class="mt"><span class="mn">${esc(m.name)}</span><span class="md">${esc(m.desc)}</span></span>`;
    b.onclick = () => placeOrder(i); list.appendChild(b);
  });
}
function openOrder() {
  for (const k in keys) keys[k] = false; resetJoy();
  $('#orderNote').textContent = held ? `지금 들고 있는 ${MENU[held.idx].name}는 새 메뉴를 받으면 바뀌어요` : '';
  renderOrderList(); openModal('#orderModal');
}
function placeOrder(i) {
  closeModal('#orderModal');
  Object.assign(order, { state: 'brewing', idx: i, t: 0, emit: 0 });
  decorate(barista, { name: '바리스타', level: null, bubble: '☕ 만드는 중...' });
  toast(`${MENU[i].emoji} ${MENU[i].name} 주문 완료!`);
  Ambience.fx('clink'); setTimeout(() => Ambience.fx('steam'), 900);
}
export function updateOrder(dt, t) {
  if (order.state !== 'brewing') return;
  order.t += dt; const k = order.t, b = barista;
  // busy routine: dash to the espresso machine, work it, dash back
  let tx = BARISTA_HOME.x;
  if (k < 1.0) tx = MACHINE_X * (k / 1.0);
  else if (k < 3.1) tx = MACHINE_X;
  else if (k < 4.1) tx = MACHINE_X * (1 - (k - 3.1) / 1.0);
  const dx = tx - b.position.x; b.position.x = tx;
  const working = k >= 1.0 && k < 3.1;
  b.rotation.y = Math.abs(dx) > 0.0005 ? (dx > 0 ? PI / 2 : -PI / 2) : (working ? Math.sin(t * 9) * 0.35 : 0);
  b.userData.inner.position.y = Math.abs(Math.sin(t * (working ? 16 : 12))) * 0.09;
  b.userData.inner.rotation.z = Math.sin(t * 13) * 0.08;
  order.emit -= dt;
  if (order.emit <= 0) {
    order.emit = 0.08;
    if (working) { puff(-2.9 + rnd(-0.25, 0.25), 1.45, CZ - 0.05, 1.2); puff(-2.9 + rnd(-0.3, 0.3), 1.6, CZ + 0.1, 0.9); }
    puff(b.position.x, 1.35 + rnd(0, 0.3), b.position.z + 0.45, 0.8);           // steam in front of the barista
  }
  if (k >= BREW_TIME) finishBrew();
}
function finishBrew() {
  barista.position.set(BARISTA_HOME.x, 0, BARISTA_HOME.z); barista.rotation.y = 0;
  const m = MENU[order.idx], item = MENU_MODELS[order.idx]();
  item.position.set(0, 1.067, CZ + 0.22); item.scale.setScalar(0.01); scene.add(item);
  tweens.push({ t: 0, dur: 0.35, update: k => item.scale.setScalar(Math.max(0.01, MODEL_SCALE * (k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15))), done: () => {} });
  for (let i = 0; i < 6; i++) puff(rnd(-0.2, 0.2), 1.3, CZ + 0.2, 0.7);
  order.item = item; order.state = 'ready';
  decorate(barista, { name: '바리스타', level: null, bubble: '🔔 나왔어요!' });
  Ambience.fx('clink');
  if (!(G.screen === 'cafe' && inCounterZone() && !G.seated)) toast(`🔔 ${m.name} 나왔어요! 카운터에서 받아가세요`, 3200);
}
export function handHolder() {                      // a little hand + the item, carried at the character's side
  const h = new THREE.Group(); h.position.set(0.41, 0.62, 0.1);
  return h;
}
export function takeItem() {
  if (order.state !== 'ready') return;
  const item = order.item, idx = order.idx;
  order.state = 'idle'; order.item = null;
  decorate(barista, { name: '바리스타', level: null });
  if (held) { held.holder.parent && held.holder.parent.remove(held.holder); held = null; }
  const holder = handHolder(); player.userData.inner.add(holder);
  const from = item.position.clone(), to = new THREE.Vector3();
  holder.visible = false;
  tweens.push({
    t: 0, dur: 0.45,
    update: k => { holder.updateWorldMatrix(true, false); holder.getWorldPosition(to); const e = k * k * (3 - 2 * k); item.position.lerpVectors(from, to, e); item.position.y += Math.sin(k * PI) * 0.4; },
    done: () => {
      scene.remove(item); holder.add(item); item.position.set(0, -0.05, 0.02); item.scale.setScalar(HELD_SCALE); holder.visible = true;
      held = { holder, idx }; toast(`${MENU[idx].emoji} ${MENU[idx].name}를 받았어요`);
    }
  });
}
// a small bar at the bottom that shows only while you're passing by the counter
let cpKey = '';
export function checkCounter() {
  const show = G.screen === 'cafe' && !G.seated && !G.transitioning && inCounterZone() && !$$('.modal').some(m => !m.classList.contains('hidden'));
  atCounter = show;
  const key = show ? order.state + order.idx : '';
  if (key === cpKey) return;
  cpKey = key;
  const el = $('#counterPrompt'), btn = $('#cpBtn');
  if (!show) { el.classList.remove('show'); return; }
  if (order.state === 'idle') { $('#cpText').textContent = '바리스타 · 뭐 한 잔 드릴까요?'; btn.textContent = '☕ 주문하기'; btn.classList.remove('hidden'); }
  else if (order.state === 'brewing') { $('#cpText').textContent = `${MENU[order.idx].emoji} ${MENU[order.idx].name} 만드는 중...`; btn.classList.add('hidden'); }
  else { $('#cpText').textContent = `🔔 ${MENU[order.idx].name} 나왔어요!`; btn.textContent = '🙌 받기'; btn.classList.remove('hidden'); }
  el.classList.add('show');
}
// 2층 반납대: a brown button at the bottom while holding a drink nearby
export const RET = { x: OX - 4.4 * 1.3, z: 2.1 * 1.3 };
let atReturn = false;
const inReturnZone = () => G.floorNo === 2 && Math.abs(player.position.x - RET.x) < 1.7 && player.position.z > RET.z - 1.7 && player.position.z < RET.z;
export function checkReturn() {
  const show = !!held && G.screen === 'cafe' && !G.seated && !G.transitioning && inReturnZone() && !$$('.modal').some(m => !m.classList.contains('hidden'));
  if (show !== atReturn) {
    atReturn = show; const b = $('#returnBtn');
    b.textContent = matchMedia('(pointer:coarse)').matches ? '음료 반납하기' : 'E 음료 반납하기';
    $('#returnWrap').classList.toggle('show', show);
  }
}
export function returnAction() {
  if (!atReturn || !held) return false;
  const { holder, idx } = held; held = null;
  const item = holder.children[0], from = new THREE.Vector3(), to = new THREE.Vector3(RET.x + (Math.random() - 0.5) * 1.2, 1.36, RET.z);
  holder.parent && holder.parent.remove(holder);
  if (item) {
    holder.getWorldPosition(from); item.getWorldPosition(from);
    item.position.copy(from); scene.add(item);
    tweens.push({ t: 0, dur: 0.45, update: k => { const e = k * k * (3 - 2 * k); item.position.lerpVectors(from, to, e); item.position.y += Math.sin(k * PI) * 0.35; },
      done: () => setTimeout(() => scene.remove(item), 1200) });
  }
  Ambience.fx('clink');
  toast(`${MENU[idx].emoji} 잘 마셨어요! 반납 완료`);
  checkReturn();
  return true;
}
$('#returnBtn').addEventListener('click', returnAction);
export function counterAction() {
  if (!atCounter) return false;
  if (order.state === 'idle') { openOrder(); return true; }
  if (order.state === 'ready') { takeItem(); return true; }
  return false;
}
$('#cpBtn').addEventListener('click', counterAction);
export function resetOrder() {                       // leaving the cafe: nothing in hand, counter cleared
  if (held) { held.holder.parent && held.holder.parent.remove(held.holder); held = null; }
  if (order.item) { scene.remove(order.item); order.item = null; }
  Object.assign(order, { state: 'idle', idx: -1, t: 0 });
  barista.position.set(BARISTA_HOME.x, 0, BARISTA_HOME.z); barista.rotation.y = 0;
  decorate(barista, { name: '바리스타', level: null });
  closeModal('#orderModal'); $('#counterPrompt').classList.remove('show'); cpKey = '';
}

