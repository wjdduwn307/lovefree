// Supabase 클라이언트 + 구글 로그인 (연애해방과 같은 프로젝트·같은 계정)
// 아직 게임에 연결 안 됨 — 다음 단계에서 profile.js / flow.js가 이걸 import.
//
// 개발 중(localhost:5173)에 구글 로그인을 쓰려면 Supabase 대시보드
//   Authentication → URL Configuration → Redirect URLs 에 http://localhost:5173/** 추가
// (Site URL은 사이트 주소 그대로 둘 것)

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('.env에 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY가 필요합니다 (.env.example 참고)');

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

// 지금 로그인한 사용자 (없으면 null). 구글 로그인에서 돌아온 직후에도 세션을 읽어 옴.
export async function getUser() {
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
