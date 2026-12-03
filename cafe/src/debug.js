// ?debug in the URL exposes the game state as window.__cafe (for testing in the console / Playwright)
import { G } from './core/state.js';
import { camera } from './core/renderer.js';
import { player, collides } from './game/player.js';
import { TABLES } from './world/floor1.js';
import { SEATS } from './world/floor2.js';
import { sitSolo, reach } from './game/seating.js';
import { setFloorEnv } from './game/flow.js';
import { order, takeItem, held, RET } from './order/ordering.js';
import { free } from './chat/freeChat.js';

if (new URLSearchParams(location.search).has('debug')) {
  window.__cafe = {
    G, camera, player, TABLES, SEATS, sitSolo, reach, collides, setFloorEnv, order, takeItem, RET, free,
    get held() { return held; }, get seated() { return G.seated; }, get floorNo() { return G.floorNo; },
  };
}
