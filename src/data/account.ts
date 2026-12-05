import { api } from "../lib/api"
import { supabase } from "../lib/supabase"

// 탈퇴 직후 로그아웃 안내 대신 "탈퇴 완료" 안내를 띄우기 위한 표시
let withdrawn = false

export function takeWithdrawn() {
  const value = withdrawn
  withdrawn = false
  return value
}

// 회원 탈퇴. 서버가 계정을 지우면 글·댓글·장소 후기는 "떠난 해방이"의 글로 남아요.
// 관리자 계정은 서버가 막음 (403)
export async function deleteAccount() {
  await api.delete("/api/users/account")
  withdrawn = true
  // 계정이 이미 지워져서 서버 로그아웃 요청은 실패할 수 있음. 브라우저의 로그인 정보만 지우면 됨
  await supabase.auth.signOut({ scope: "local" })
}
