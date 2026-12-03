// 실제 사람끼리의 1:1 대화 (1층 칸막이석·2인석). 로그인했을 때만 켜짐 — 로그인 안 한 개발 모드는 예전처럼 NPC만.
//
//  - 다른 사람이 앉아 있는 자리는 좌석 현황판(cafe_seat_board)으로 받아 그 자리에 캐릭터를 앉혀 보여줌
//  - 자리 잡기/대화방/메시지/들어준 횟수는 cafeNet(=Supabase RPC + 방 채널)이 처리
//  - 대화 내용은 서버에 24시간만 남았다가 지워짐 (신고 확인용, supabase/002_live_chat.sql)
import '../core/util.js';   // waits for the fonts before anything draws text
import { isSignedIn } from '../core/profile.js';
import { scene } from '../core/renderer.js';
import { G } from '../core/state.js';
import { makeMember, seatChar } from '../game/npcs.js';
import { TABLES } from '../world/floor1.js';
import { createCafeNet } from './cafeNet.js';
import { key, supabase, url } from './supabase.js';

export let net = null;
export const LIVE_KINDS = ['booth', 'two'];                 // 실제 사람과 대화하는 자리 (4인석·2층은 아직 NPC/혼자)
export const isLiveSeat = s => Boolean(net) && !s.table.f2 && LIVE_KINDS.includes(s.table.kind);

let accessToken = null;
export async function initLive() {
  if (!supabase || !isSignedIn()) return;
  net = createCafeNet(supabase); G.live = true;            // npcs.js가 1:1 자리에 NPC를 앉히지 않게
  const { data } = await supabase.auth.getSession();
  accessToken = data.session?.access_token ?? null;
  supabase.auth.onAuthStateChange((_e, session) => { accessToken = session?.access_token ?? null; });
  await supabase.rpc('leave_seat');                         // 새로고침 전에 앉아 있던 자리가 남아 있으면 정리
  net.on.seats = refreshBoard;                              // 좌석·방이 바뀌면 (층 채널은 net/walkers.js가 들어감)
  net.on.floorJoined = refreshBoard;
  setInterval(refreshBoard, 15000);                         // 끊겨서 사라진 자리(알림 없음)도 반영되게
  // 창을 닫거나 다른 페이지로 가면 자리를 바로 비움 (안 그러면 45초 동안 남아 보임)
  addEventListener('pagehide', () => {
    if (!G.seated?.live || !accessToken) return;
    fetch(`${url}/rest/v1/rpc/leave_seat`, {
      method: 'POST', keepalive: true, body: '{}',
      headers: { apikey: key, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    });
  });
}

/* ---------- 다른 사람이 앉은 자리 ---------- */
export const remotes = new Map();                          // 'b2.0' → { ch, seat, row, sig }
const sigOf = r => [r.role, r.title, r.nickname, r.level, r.color, r.hair, r.busy].join('|');
let boardBusy = false, boardAgain = false;

export async function refreshBoard() {
  if (!net) return;
  if (boardBusy) { boardAgain = true; return; }
  boardBusy = true;
  try {
    const rows = G.screen === 'cafe' ? await net.seatBoard() : [];
    if (!rows) return;
    const want = new Map();
    for (const r of rows) {
      const seat = TABLES[r.table_id]?.seats[r.idx];
      if (seat && LIVE_KINDS.includes(seat.table.kind)) want.set(`${r.table_id}.${r.idx}`, { ...r, seat });
    }
    for (const [k, e] of remotes) if (want.get(k) === undefined || sigOf(want.get(k)) !== e.sig) removeRemote(k);
    for (const [k, r] of want) {
      if (remotes.has(k) || r.seat.occ === 'npc' || r.seat.occ === 'me') continue;
      const data = r.role === 'talk'
        ? { type: 'talker', script: { topic: r.title } }
        : { type: 'listener', name: r.nickname, lv: r.level, color: r.color || '#ff8fab', hair: r.hair || '#4a2f3a' };
      const bubble = r.busy ? undefined : r.role === 'talk' ? (r.title ? 'THOUGHT' : undefined) : '🙋 들어줄게요';
      const ch = makeMember(data, bubble);
      seatChar(ch, r.seat); r.seat.occ = 'remote';
      remotes.set(k, { ch, seat: r.seat, row: r, sig: sigOf(r) });
    }
  } finally {
    boardBusy = false;
    if (boardAgain) { boardAgain = false; refreshBoard(); }
  }
}
function removeRemote(k) {
  const e = remotes.get(k); if (!e) return;
  scene.remove(e.ch); if (e.seat.occ === 'remote') e.seat.occ = null;
  remotes.delete(k);
}
// 카페에 새로 들어오거나 나갈 때 (NPC를 다시 배치하면 좌석 표시가 초기화되므로 같이 다시 그림)
export function resetRemotes() { for (const k of [...remotes.keys()]) removeRemote(k); refreshBoard(); }
export const remoteAt = seat => [...remotes.values()].find(e => e.seat === seat);
export const partnerLabel = row => row.role === 'talk' ? '해방이' : `${row.nickname} · Lv.${row.level}`;

/* ---------- 메시지: 내가 보낸 것은 바로 보여주고, 서버가 다시 보내준 같은 메시지는 건너뜀 ---------- */
const myIds = new Set(), inflight = new Set();
export async function sendLive(text) {
  const p = net.sendMessage(text);
  inflight.add(p);
  try { myIds.add(await p); return null; }
  catch (e) {
    const m = String(e?.message || '');
    return m.includes('slow down') ? '너무 빨리 보내고 있어요. 잠시 후 다시 보내주세요'
      : m.includes('not in an active room') ? '대화가 끝나서 보낼 수 없어요' : '메시지를 보내지 못했어요';
  } finally { inflight.delete(p); }
}
export async function isMine(id) {
  await Promise.allSettled([...inflight]);
  return myIds.has(id);
}
export const REASONS = { taken: '방금 다른 사람이 앉았어요', same_role: '같은 역할끼리는 마주 앉을 수 없어요', role_full: '자리가 다 찼어요', no_table: '앉을 수 없는 자리예요' };
