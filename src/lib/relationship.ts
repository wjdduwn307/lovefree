// 연애 기간은 DB에 "2년 3개월", "8개월", "3년" 같은 글자로 저장해요.
// 선택 안 함이면 null로 저장해요.

export const MAX_YEARS = 99
export const MAX_MONTHS = 11

// 년, 개월 숫자를 저장용 글자로 바꿔요. 둘 다 비어 있으면 null
export function formatRelationship(years: string, months: string) {
  const y = Number(years) || 0
  const m = Number(months) || 0
  if (!years && !months) return null
  if (y === 0 && m === 0) return "1개월 미만"
  if (y === 0) return `${m}개월`
  if (m === 0) return `${y}년`
  return `${y}년 ${m}개월`
}

// 저장된 글자에서 년, 개월 숫자를 다시 꺼내요 (프로필 화면 입력칸 채우기용).
// 예전 형식("1년 이상 3년 미만" 같은 구간)은 숫자로 바꿀 수 없어서 null
export function parseRelationship(value: string | null | undefined) {
  if (!value) return null
  if (value === "1개월 미만") return { years: "0", months: "0" }
  const match = value.match(/^(?:(\d+)년)?\s*(?:(\d+)개월)?$/)
  if (!match || (!match[1] && !match[2])) return null
  return { years: match[1] ?? "", months: match[2] ?? "" }
}

// 글·댓글에 함께 저장할 글자: 관계 상태 + 관계 기간 → "솔로 · 2년", "커플", "8개월". 둘 다 없으면 null
export function relationshipLabel(status: string | null | undefined, period: string | null | undefined) {
  return [status, period].filter(Boolean).join(" · ") || null
}

// 화면에 보여줄 글자. 없으면 null이라서 표시할 곳에서 숨기면 돼요.
// 예전 댓글의 "2년째 연애 중" 같은 표현은 "2년"으로 줄여서 보여줘요.
export function displayRelationship(value: string | null | undefined) {
  if (!value) return null
  const text = value.replace(/째\s*연애\s*중$/, "").trim()
  return text || null
}
