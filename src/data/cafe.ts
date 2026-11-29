import { supabase } from "../lib/supabase"

// 연애해방 cafe(/cafe/)에서 정한 내 닉네임. 카페 프로필이 없거나 로그인 안 했으면 null
// cafe_profiles는 RLS로 본인 행만 읽을 수 있음
export async function fetchMyCafeNickname(userId: string) {
  const { data, error } = await supabase
    .from("cafe_profiles")
    .select("nickname")
    .eq("user_id", userId)
    .maybeSingle()
  if (error) return null
  return data?.nickname?.trim() || null
}
