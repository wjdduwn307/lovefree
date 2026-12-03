import '../core/util.js';   // waits for the fonts before anything draws text
import { colliders } from '../core/helpers.js';
import { levelOf, profile } from '../core/profile.js';
import { G } from '../core/state.js';
import { decorate, makeCharacter } from '../world/characters.js';

/* ================= player ================= */
export const player = makeCharacter(profile.color, profile.hair);
const PR = 0.36;
export const SPAWN = { x: 2.2, z: 6.4 };
export const MENU_POS = { x: 2.2, z: 0.6 };
export function collides(x, z) {
  for (const c of colliders) {
    const nx = Math.max(c.minX, Math.min(x, c.maxX)), nz = Math.max(c.minZ, Math.min(z, c.maxZ));
    if ((x - nx) ** 2 + (z - nz) ** 2 < PR * PR) return true;
  }
  return false;
}
export function decoratePlayer(bubble, topic) {
  const lv = levelOf(profile.count);
  if (G.screen === 'cafe' && G.role === 'talk') decorate(player, { anon: true, isMe: true, bubble, topic });
  else decorate(player, { name: profile.nick, level: lv, isMe: true, halo: true, wings: lv >= 10, bubble });
}

