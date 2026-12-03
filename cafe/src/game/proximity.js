import '../core/util.js';   // waits for the fonts before anything draws text
import { G } from '../core/state.js';
import { npcs } from './npcs.js';
import { player } from './player.js';
import { reach } from './seating.js';
import { barista } from '../world/floor1.js';

/* ---------- who shows what, by distance ---------- */
const nearSeat = (s, pad) => Math.hypot(player.position.x - s.x, player.position.z - s.z) < reach(s) + pad;
export const nearTable = (t, pad) => t.seats.some(s => nearSeat(s, pad));
const tableBusy = t => t.seats.every(s => s.occ === 'npc' || s.occ === 'reserved');   // everyone seated → chatting
export function updateTagVisibility(showTags) {
  const b = barista.userData; if (b.label) b.label.visible = showTags;
  const me = G.seated && !G.seated.casual;
  for (const n of npcs) {
    const u = n.ch.userData, seat = u.seat, t = seat && seat.table;
    // chatting tables: names only when you walk up (same range as "대화 중이에요")
    const chatting = t && tableBusy(t);
    const tagOn = showTags && (!chatting || (!me && nearTable(t, 0.25)));
    if (u.label) u.label.visible = tagOn;
    if (u.bubble) u.bubble.visible = tagOn && !chatting;
    if (u.thought) u.thought.visible = tagOn && !chatting;
    // a waiting 해방이's topic: only when you're close enough for "맞은편에 앉아 바로 대화하기"
    if (u.topic) u.topic.visible = showTags && !chatting && !G.seated && n.state === 'waiting' && nearSeat(n.seat, 0.1);
  }
}

