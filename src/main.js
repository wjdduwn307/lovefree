// 연애해방 3D 상담카페 — entry. Modules run in this order (the same order the old single file ran in).

import './core/util.js';
import './core/profile.js';
import './core/renderer.js';
import './core/helpers.js';
import './world/characters.js';
import './data/menu.js';
import './world/textures.js';
import './world/furniture.js';
import './world/floor1.js';
import './world/floor2.js';
import './world/hearts.js';
import './game/npcs.js';
import './game/player.js';
import './audio/ambience.js';
import './ui/menuScreen.js';
import './ui/modals.js';
import './game/flow.js';
import './game/seating.js';
import './chat/groupChat.js';
import './chat/chat.js';
import './chat/freeChat.js';
import './order/menuModels.js';
import './order/ordering.js';
import './game/input.js';
import './game/proximity.js';
import './game/loop.js';
import './debug.js';

import { SESSION_KEY, startCafe } from './game/flow.js';
import { frame } from './game/loop.js';
import { placeMenu, refreshMenu } from './ui/menuScreen.js';
import { populate } from './game/npcs.js';

// ---- start-up: runs once every module above has finished loading ----
placeMenu(); populate('listen'); refreshMenu();
// 연결이 끊겼다가 다시 들어오면(새로고침 포함) 마지막 층의 시작 지점에서 이어서
try { const ss = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); if (ss && (ss.role === 'listen' || ss.role === 'talk')) { startCafe.reconnect = true; startCafe(ss.role, ss.floor === 2 ? 2 : 1); } } catch (e) {}
requestAnimationFrame(frame);
