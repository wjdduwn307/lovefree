import '../core/util.js';   // waits for the fonts before anything draws text
import { FREE_REPLY, free, freeSay } from './freeChat.js';
import { groupRespond } from './groupChat.js';
import { levelOf, profile } from '../core/profile.js';
import { G } from '../core/state.js';
import { $ } from '../core/util.js';

/* ---------- chat ---------- */
export const chatEl = $('#chat'), msgsEl = $('#msgs'), chatInput = $('#chatInput');
let typingEl = null, followIdx = 0; G.chatSession = 0; G.myReplies = 0;
const REPLIES = [
  { k: ['헤어', '이별', '전남친', '전여친', '차였', '찼'], a: ['이별은 생각보다 오래, 천천히 아파요. 요즘 가장 자주 떠오르는 순간은 언제예요?', '잊으려고 애쓰기보다 지금 마음이 어떤지부터 같이 봐요. 잠은 잘 자고 있어요?'] },
  { k: ['짝사랑', '좋아하', '고백'], a: ['누군가를 좋아하는 마음, 그 자체로 참 예뻐요. 그 사람의 어떤 점이 좋았어요?', '고백을 고민 중이라면, 가장 걱정되는 게 뭔지부터 얘기해볼까요?'] },
  { k: ['썸'], a: ['썸은 설레면서도 제일 헷갈리는 시기죠. 상대의 어떤 행동이 마음에 걸려요?', '지금 관계에서 내가 원하는 속도가 어느 정도인지 먼저 생각해보면 좋아요.'] },
  { k: ['싸웠', '싸움', '다퉜', '화났', '서운'], a: ['서운한 마음이 쌓였던 것 같아요. 싸움의 시작이 됐던 말이 기억나요?', '누가 옳은지보다, 그때 정말 듣고 싶었던 말이 뭐였는지 생각해봐요.'] },
  { k: ['연락', '답장', '읽씹', '카톡'], a: ['연락 문제는 마음을 많이 흔들죠. 연락이 줄었을 때 어떤 생각이 먼저 들었어요?', '연락에 대한 기대가 서로 달랐을 수도 있어요. 대화로 맞춰본 적 있어요?'] },
  { k: ['외로', '혼자', '쓸쓸'], a: ['외로움은 이상한 게 아니에요. 하루 중 언제 그 마음이 가장 커져요?', '연애가 아니어도 마음을 채워주는 순간이 있을 거예요. 최근에 좋았던 순간이 있어요?'] },
];
const DEFAULTS = ['그랬군요. 그때 어떤 기분이 들었어요?', '천천히 말해도 괜찮아요. 조금만 더 들려줄래요?', '그 마음, 충분히 그럴 수 있어요. 지금 가장 바라는 건 뭐예요?', '얘기해줘서 고마워요. 그 상황에서 상대는 어떤 반응이었어요?'];
const used = new Map();
export const pick = list => { const i = used.get(list) ?? 0; used.set(list, i + 1); return list[i % list.length]; };
export const replyFor = text => { for (const r of REPLIES) if (r.k.some(k => text.includes(k))) return pick(r.a); return pick(DEFAULTS); };

export function addMsg(text, who, from) {
  const d = document.createElement('div'); d.className = 'msg ' + who; d.textContent = text;
  if (from) { const f = document.createElement('span'); f.className = 'from'; f.textContent = from; d.prepend(f); }
  msgsEl.appendChild(d); msgsEl.scrollTop = msgsEl.scrollHeight;
}
export function showTyping() { if (typingEl) return; typingEl = document.createElement('div'); typingEl.className = 'msg them typing'; typingEl.innerHTML = '<i></i><i></i><i></i>'; msgsEl.appendChild(typingEl); msgsEl.scrollTop = msgsEl.scrollHeight; }
export function hideTyping() { if (typingEl) { typingEl.remove(); typingEl = null; } }
function say(texts, cls, first = 700, done) {
  const s = G.chatSession; let delay = first;
  texts.forEach((t, i) => {
    setTimeout(() => { if (s === G.chatSession) showTyping(); }, delay - 600);
    delay += 0;
    setTimeout(() => {
      if (s !== G.chatSession) return; hideTyping(); addMsg(t, cls);
      if (i === texts.length - 1 && done) done();
    }, delay);
    delay += 1300;
  });
}
export function openChat(n) {
  G.chatSession++; hideTyping(); msgsEl.innerHTML = ''; G.myReplies = 0; followIdx = 0;
  const where = { booth: '칸막이석', two: '2인석', four: '4인석' }[n.table.kind];
  if (n.data.type === 'talker') {
    $('#chatTitle').textContent = '해방이의 고민'; $('#chatAvatar').textContent = '💭'; $('#endBtn').textContent = '상담 마치기';
    $('#chatSub').textContent = `● ${where} · 나는 ${profile.nick} Lv.${levelOf(profile.count)}`;
    chatInput.placeholder = '따뜻하게 답해주세요';
    addMsg('NPC 해방이와의 연습 대화예요 · 2번 이상 답하고 마치면 1회로 기록돼요', 'sys');
    if (n.data.script.topic) addMsg('💭 고민 제목 · ' + n.data.script.topic, 'sys');
    say(n.data.script.intro, 'them', 900);
  } else {
    $('#chatTitle').textContent = `${n.data.name} · Lv.${n.data.lv}`; $('#chatAvatar').textContent = n.data.emoji; $('#endBtn').textContent = '대화 마치기';
    $('#chatSub').textContent = n.title ? `● ${where} · 💭 ${n.title}` : `● ${where} · 나는 익명 해방이`;
    chatInput.placeholder = '고민을 편하게 적어주세요';
    addMsg('데모 · NPC가 자동으로 답하는 대화예요. 상대에겐 "해방이"로만 보여요', 'sys');
    if (n.title) addMsg(`💭 고민 제목 · ${n.title}`, 'sys');
    say([n.title ? `"${n.title}" 제목 보고 왔어요. ${n.data.name}예요 😇 끝까지 들을게요. 어떤 일이 있었는지 편하게 이야기해 주세요.`
      : `안녕하세요, ${n.data.name}예요 😇 끝까지 들을게요. 편하게 이야기해 주세요.`], 'them angel', 900);
  }
  showChat(true);
}
export function closeChat() { G.chatSession++; hideTyping(); showChat(false); }
export function showChat(v) { chatEl.classList.toggle('show', v); if (!v) chatInput.blur(); }
$('#chatClose').addEventListener('click', () => showChat(false));
$('#chatToggle').addEventListener('click', () => showChat(!chatEl.classList.contains('show')));
$('#chatForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = chatInput.value.trim(); if (!text || !G.seated) return;
  chatInput.value = ''; addMsg(text, 'me'); G.myReplies++;
  if (free.joined) { if (!free.people.length) return; const ss = G.chatSession, p = free.people[Math.floor(Math.random() * free.people.length)];
    setTimeout(() => { if (ss === G.chatSession) showTyping(); }, 500);
    setTimeout(() => { if (ss === G.chatSession) { hideTyping(); freeSay(p, pick(FREE_REPLY)); } }, 1300 + Math.random() * 700);
    free.timer = Math.max(free.timer, 5); return; }
  const n = G.seated;
  if (n.mode === 'group') { groupRespond(text); return; }
  if (n.data.type === 'talker') {
    const f = n.data.script.follow;
    if (followIdx < f.length) {
      const last = followIdx === f.length - 1;
      say([f[followIdx++]], 'them', 1100 + Math.random() * 600, last ? () => addMsg("해방이가 고마워하고 있어요 · '상담 마치기'를 눌러 마무리해요", 'sys') : null);
    } else say(['🙂'], 'them', 900);
  } else say([replyFor(text + ' ' + (n.title || ''))], 'them angel', 1000 + Math.random() * 700);
});

