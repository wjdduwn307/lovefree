import './util.js';   // waits for the fonts before anything draws text
import { getUser, supabase } from '../net/supabase.js';

/* ================= profile ================= */
export const COLORS = ['#ff8fab', '#8cc8f0', '#8fd8b2', '#ffd27a', '#b9a8ff', '#f6a07a', '#ffffff'];
export const HAIRS = ['#4a2f3a', '#2f2a33', '#7a5236', '#c98a4b', '#8a6aa8'];
const store = {
  get() { try { return JSON.parse(localStorage.getItem('yh3d_profile') || 'null'); } catch (e) { return null; } },
  set(v) { try { localStorage.setItem('yh3d_profile', JSON.stringify(v)); } catch (e) {} }
};
export const profile = Object.assign({ nick: '익명의연애러', color: COLORS[0], hair: HAIRS[0], count: 0 }, store.get() || {});
export const levelOf = c => Math.floor(c / 5);
export const save = () => store.set(profile);


/* ================= 계정에 저장 (Supabase cafe_profiles) =================
   닉네임·옷 색·머리색은 로그인한 계정에 저장해서, 다음에 사이트에서 로그인하고 들어와도 그대로 남음.
   들어준 횟수(count)는 실제 사람과의 대화를 마칠 때 서버(finish_session)가 확인해서 올림. */
let userId = null, hasRow = false;
export const isSignedIn = () => Boolean(userId);
const isLocalDev = ['localhost', '127.0.0.1'].includes(location.hostname);

// 반환: 카페 닉네임을 아직 정하지 않았으면 true (첫 입장)
export async function initProfile() {
  if (!supabase) return false;
  const user = await getUser();
  if (!user) {
    if (isLocalDev) return false;        // 개발 중엔 로그인 없이도 둘러볼 수 있게
    location.replace('/');               // 연애해방 홈에서 로그인한 뒤 '입장하기'로 다시 들어옴
    return new Promise(() => {});        // 페이지가 넘어갈 때까지 카페를 시작하지 않음
  }
  userId = user.id;
  const { data, error } = await supabase.from('cafe_profiles')
    .select('nickname, color, hair, listen_count').eq('user_id', userId).maybeSingle();
  if (error) { console.warn('[cafe] 프로필을 불러오지 못했어요', error); return false; }
  hasRow = Boolean(data);
  if (data?.nickname) profile.nick = data.nickname;
  if (data) { profile.color = data.color; profile.hair = data.hair; }
  profile.count = data?.listen_count ?? 0;   // 들어준 횟수는 서버가 확인해서 올린 값만 씀
  save();
  return !data?.nickname;
}

// 반환: 저장 성공 여부 (로그인 안 한 개발 모드에선 항상 true)
export async function saveRemote() {
  if (!supabase || !userId) return true;
  const row = { nickname: profile.nick, color: profile.color, hair: profile.hair };
  const update = () => supabase.from('cafe_profiles').update(row).eq('user_id', userId);
  let { error } = hasRow ? await update()
    : await supabase.from('cafe_profiles').insert({ user_id: userId, ...row });
  if (error?.code === '23505') ({ error } = await update());   // 다른 탭에서 먼저 만들어진 경우
  if (error) { console.warn('[cafe] 프로필을 저장하지 못했어요', error); return false; }
  hasRow = true;
  return true;
}
