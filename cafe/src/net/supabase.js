// Supabase 클라이언트 + 구글 로그인 (연애해방과 같은 프로젝트·같은 계정)
// core/profile.js가 이걸로 카페 프로필(닉네임·색)을 불러오고 저장함.
//
// 개발 중(localhost:5173)에 구글 로그인을 쓰려면 Supabase 대시보드
//   Authentication → URL Configuration → Redirect URLs 에 http://localhost:5173/** 추가
// (Site URL은 사이트 주소 그대로 둘 것)

import { createClient } from '@supabase/supabase-js';

export const url = import.meta.env.VITE_SUPABASE_URL;
export const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// 설정이 없으면 카페가 통째로 멈추지 않게 null로 두고, 프로필은 이 브라우저에만 저장함
if (!url || !key) console.warn('[cafe] .env에 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY가 없어 로그인 없이 동작해요 (.env.example 참고)');

// 카페는 사이트와 같은 주소(/cafe/)에서 열리므로, 사이트에서 로그인한 정보를 그대로 읽음
export const supabase = url && key ? createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;

// 지금 로그인한 사용자 (없으면 null). 구글 로그인에서 돌아온 직후에도 세션을 읽어 옴.
export async function getUser() {
  if (!supabase) return null;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user ?? null;
}

// 구글 로그인 → 구글 → Supabase → 지금 페이지로 돌아옴
export function signInWithGoogle() {
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + location.pathname },
  });
}

export const signOut = () => supabase.auth.signOut();

// 로그인/로그아웃/토큰 갱신 때마다 호출. Realtime도 새 토큰을 쓰도록 맞춰 줌(private 채널 권한 확인용).
export function onAuthChange(cb) {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    if (session) supabase.realtime.setAuth(session.access_token);
    cb(session?.user ?? null);
  });
  return () => subscription.unsubscribe();
}
