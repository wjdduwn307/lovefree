import '../core/util.js';   // waits for the fonts before anything draws text
import { chatEl } from '../chat/chat.js';
import { renderer } from '../core/renderer.js';
import { G } from '../core/state.js';
import { $ } from '../core/util.js';
import { changeFloor, stayFloor, stayInCafe } from './flow.js';
import { PITCH_MAX, PITCH_MIN } from './loop.js';
import { player } from './player.js';
import { net } from '../net/live.js';
import { CHATTING, finishSession, interact, seatShift, sliding, standCasual, startRelax } from './seating.js';
import { closeModal, openModal } from '../ui/modals.js';

/* ================= input ================= */
export const keys = {};
export const isTyping = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
G.jumpV = 0;
function confirmEnd() {
  const m = G.seated.mode;
  $('#confirmSub').textContent = m === 'group' ? '단체 상담에서 나가요'
    : G.role === 'listen' && net && m !== 'live' ? '연습 대화는 들어준 횟수에 반영되지 않아요'
    : G.role === 'listen' ? (G.myReplies >= 2 ? '들어준 횟수에 1회가 기록돼요' : '답장이 2번 미만이라 들어준 횟수에는 반영되지 않아요')
    : '상대와의 대화를 마치고 자리에서 일어나요';
  openModal('#confirmModal');
}
$('#cNo').addEventListener('click', () => closeModal('#confirmModal'));
$('#cYes').addEventListener('click', () => { closeModal('#confirmModal'); finishSession(); });
addEventListener('keydown', e => {
  if (isTyping()) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur();
    if (e.repeat) return;
    const confirmOpen = !$('#confirmModal').classList.contains('hidden');
    if (confirmOpen) return;
    if (G.screen === 'cafe' && G.seated && G.seated.casual) { if (!G.transitioning && !sliding) standCasual(); return; }
    if (G.screen === 'cafe' && G.seated && CHATTING.includes(G.seated.mode)) { if (!chatEl.classList.contains('show')) confirmEnd(); return; }
    if (!G.seated && !G.transitioning && player.position.y <= 0.001) G.jumpV = 6.2;
    return;
  }
  if (!$('#relaxModal').classList.contains('hidden')) {
    if (e.code === 'Escape') closeModal('#relaxModal');
    if (e.code === 'Enter') { e.preventDefault(); startRelax(); }
    return;
  }
  if (!$('#floorModal').classList.contains('hidden')) {
    if (e.code === 'Escape') stayFloor();
    if (e.code === 'Enter') { e.preventDefault(); changeFloor(); }
    return;
  }
  if (!$('#exitModal').classList.contains('hidden')) {
    if (e.code === 'Escape') stayInCafe();
    if (e.code === 'Enter') { e.preventDefault(); $('#exYes').click(); }
    return;
  }
  if (!$('#confirmModal').classList.contains('hidden')) {
    if (e.code === 'Escape') closeModal('#confirmModal');
    if (e.code === 'Enter') { e.preventDefault(); $('#cYes').click(); }
    return;
  }
  keys[e.code] = true;
  if (!e.repeat && seatShift(e.code)) return;
  if (e.code === 'KeyE' && G.screen === 'cafe') interact();
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' && !isTyping()) e.preventDefault(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
export const joy = { x: 0, z: 0, id: null };
const joyEl = $('#joy'), knob = $('#knob');
function updateJoy(t) {
  const r = joyEl.getBoundingClientRect(), max = r.width / 2;
  let dx = t.clientX - (r.left + max), dy = t.clientY - (r.top + max);
  const len = Math.hypot(dx, dy); if (len > max) { dx *= max / len; dy *= max / len; }
  knob.style.transform = `translate(${dx}px,${dy}px)`; joy.x = dx / max; joy.z = dy / max;
}
export function resetJoy() { joy.id = null; joy.x = joy.z = 0; knob.style.transform = ''; }
joyEl.addEventListener('touchstart', e => { const t = e.changedTouches[0]; joy.id = t.identifier; updateJoy(t); e.preventDefault(); }, { passive: false });
joyEl.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === joy.id) updateJoy(t); e.preventDefault(); }, { passive: false });
joyEl.addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === joy.id) resetJoy(); });
joyEl.addEventListener('touchcancel', resetJoy);

// drag: main screen → spin my character / cafe → orbit camera (any mouse button, incl. middle)
const cv = renderer.domElement;
export let drag = null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });   // stop middle-click autoscroll
cv.addEventListener('pointerdown', e => {
  if (G.screen === 'cafe' && G.seated && (!G.seated.casual || G.seated.relax)) return;
  drag = { id: e.pointerId, x: e.clientX, last: e.clientX, lastY: e.clientY }; cv.setPointerCapture(e.pointerId);
  document.body.classList.add('dragging'); if (e.button === 1) e.preventDefault();
});
cv.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.last, dy = e.clientY - drag.lastY; drag.last = e.clientX; drag.lastY = e.clientY;
  if (G.screen === 'menu') { G.menuDragged = true; player.rotation.y += dx * 0.012; G.menuSpin = dx * 0.012; }
  else { G.camYaw -= dx * 0.006; G.camPitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, G.camPitch + dy * 0.005)); }
});
const endDrag = e => { if (drag && e.pointerId === drag.id) { drag = null; document.body.classList.remove('dragging'); } };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
// wheel: zoom · trackpad sideways swipe: rotate · pinch: zoom
cv.addEventListener('wheel', e => {
  e.preventDefault();
  const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
  if (G.screen === 'menu') { G.menuDragged = true; player.rotation.y += d * 0.004; G.menuSpin = 0; return; }
  if (G.seated && (!G.seated.casual || G.seated.relax)) return;
  const zoom = k => { G.camZoom = Math.min(1.5, Math.max(0.6, G.camZoom * Math.exp(k))); };
  if (e.ctrlKey) zoom(e.deltaY * 0.01);                                              // trackpad pinch
  else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) G.camYaw += d * 0.004;             // sideways swipe rotates
  else zoom(Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode === 1 ? 16 : 1))) * 0.0025); // wheel zooms
}, { passive: false });
addEventListener('keydown', e => {
  if (isTyping() || G.screen !== 'cafe' || (G.seated && (!G.seated.casual || G.seated.relax))) return;
  if (e.code === 'KeyQ') G.camYaw += 0.35;
  if (e.code === 'KeyR') G.camYaw -= 0.35;
  if (e.code === 'KeyZ') G.camPitch = Math.min(PITCH_MAX, G.camPitch + 0.15);
  if (e.code === 'KeyX') G.camPitch = Math.max(PITCH_MIN, G.camPitch - 0.15);
});

