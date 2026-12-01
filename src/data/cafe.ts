import { supabase } from "../lib/supabase"

export type CafeProfile = { nickname: string | null; level: number }

// 연애해방 cafe(/cafe/)의 내 프로필. 카페 프로필이 없으면 닉네임 null, Lv.0
// cafe_profiles는 RLS로 본인 행만 읽을 수 있음. 레벨 = 들어준 횟수 5회마다 1 (카페의 levelOf와 같은 규칙)
export async function fetchMyCafeProfile(userId: string): Promise<CafeProfile | null> {
  const { data, error } = await supabase
    .from("cafe_profiles")
    .select("nickname, listen_count")
    .eq("user_id", userId)
    .maybeSingle()
  if (error) return null
  return {
    nickname: data?.nickname?.trim() || null,
    level: Math.floor((data?.listen_count ?? 0) / 5),
  }
}
