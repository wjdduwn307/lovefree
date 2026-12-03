import '../core/util.js';   // waits for the fonts before anything draws text
import { addMsg, chatInput, hideTyping, msgsEl, pick, replyFor, showChat, showTyping } from './chat.js';
import { levelOf, profile } from '../core/profile.js';
import { G } from '../core/state.js';
import { $ } from '../core/util.js';
import { net } from '../net/live.js';
import { GROUP_AGREE, LISTENER_GREET, groupListeners, groupTalker, memberName } from '../game/npcs.js';

/* ---------- group chat ---------- */
function refreshGroupSub() {
  const g = G.seated.group, ls = groupListeners(g).length + (G.role === 'listen' ? 1 : 0);
  $('#chatSub').textContent = `● 해방이 1 · 들어주는 사람 ${ls}명 · ${g.topic ? '💭 ' + g.topic : '주제 자유'}`;
}
function groupSay(list, first = 900) {
  const s = G.chatSession; let delay = first;
  for (const [m, text] of list) {
    setTimeout(() => { if (s === G.chatSession) showTyping(); }, delay - 600);
    setTimeout(() => {
      if (s !== G.chatSession) return; hideTyping();
      addMsg(text, m.data.type === 'listener' ? 'them angel' : 'them', memberName(m));
    }, delay);
    delay += 1400;
  }
  return delay;
}
function introduce(m, delay) {
  m.introduced = true;
  return m.data.type === 'talker' ? groupSay(m.data.script.intro.map(t => [m, t]), delay) : groupSay([[m, pick(LISTENER_GREET)]], delay);
}
export function openGroupChat(g) {
  G.chatSession++; hideTyping(); msgsEl.innerHTML = ''; G.myReplies = 0;
  for (const m of g.members) m.followIdx = 0;
  $('#chatTitle').textContent = '👥 4인석 단체 상담'; $('#chatAvatar').textContent = '👥'; $('#endBtn').textContent = '나가기';
  refreshGroupSub();
  chatInput.placeholder = G.role === 'talk' ? '고민이나 생각을 편하게 적어주세요' : '따뜻하게 답해주세요';
  addMsg(`데모 · 참여자는 NPC예요 · 나는 ${G.role === 'talk' ? '익명 해방이' : `${profile.nick} Lv.${levelOf(profile.count)}`}로 보여요`, 'sys');
  if (net) addMsg('4인석은 아직 연습 대화예요 · 들어준 횟수에 반영되지 않아요', 'sys');
  if (g.topic) addMsg('💭 주제 · ' + g.topic, 'sys');
  let d = 900;
  const ls = g.members.filter(m => m.data.type === 'listener');
  if (ls.length) { d = groupSay([[ls[0], pick(LISTENER_GREET)]], d); }
  for (const m of g.members) if (m.data.type === 'talker' && !m.introduced) d = introduce(m, d);
  showChat(true);
}
export function groupRespond(text) {
  const g = G.seated.group, ls = [...groupListeners(g)].sort(() => Math.random() - 0.5), tk = groupTalker(g);
  const out = [];
  if (G.role === 'talk') {                       // several listeners answer the one talker (me)
    if (ls[0]) out.push([ls[0], replyFor(text + ' ' + (g.topic || ''))]);
    if (ls[1] && Math.random() < 0.6) out.push([ls[1], pick(GROUP_AGREE)]);
  } else {                                     // the talker goes on; another listener may chime in
    if (tk) { const f = tk.data.script.follow; tk.followIdx = tk.followIdx || 0; out.push([tk, f[Math.min(tk.followIdx++, f.length - 1)]]); }
    if (ls[0] && Math.random() < 0.5) out.push([ls[0], pick(GROUP_AGREE)]);
  }
  groupSay(out, 1100);
}

