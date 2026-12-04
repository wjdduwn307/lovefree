import { api } from "../lib/api"

export type HotTopic = { rank: number; term: string; label: string }

export type AdminTerm = {
  term: string
  searchCount: number
  label: string | null
  pinnedRank: number | null
  hidden: boolean
  currentRank: number | null
}

export async function fetchHotTopics() {
  const { data } = await api.get<{ topics: HotTopic[] }>("/api/search/hot")
  return data.topics
}

// 화면 표시용 확인. 실제 권한은 서버(requireAdmin)와 DB에서 다시 검사함
export async function fetchIsAdmin() {
  try {
    const { data } = await api.get<{ isAdmin: boolean }>("/api/auth/me")
    return data.isAdmin === true
  } catch {
    return false
  }
}

// 같은 브라우저에서는 같은 검색어를 하루 한 번만 집계
export function recordSearch(query: string) {
  const term = query.replace(/[*\s]+/g, " ").trim().toLowerCase()
  const key = `searched:${new Date().toISOString().slice(0, 10)}:${term}`
  try {
    if (localStorage.getItem(key)) return
  } catch {
    // 저장소를 쓸 수 없는 브라우저에서는 DB의 중복 방지에 맡김
  }

  void api
    .post("/api/search/log", { term })
    .then(() => {
      try {
        localStorage.setItem(key, "1")
      } catch {
        // 저장하지 못해도 검색에는 영향 없음
      }
    })
    .catch(() => {})
}

// ---------- 관리자 ----------

const termPath = (term: string) => `/api/admin/search-terms/${encodeURIComponent(term)}`

export async function fetchAdminTerms(): Promise<AdminTerm[]> {
  const { data } = await api.get<{ terms: AdminTerm[] }>("/api/admin/search-terms")
  return data.terms
}

export async function restoreTerm(term: string) {
  await api.delete(termPath(term))
}

// 이름·고정 순위를 둘 다 비우면 서버가 원래대로 되돌림
export async function saveTerm(term: string, label: string, pinnedRank: number | null) {
  await api.put(termPath(term), { label: label.trim() || null, pinnedRank })
}

export async function hideTerm(term: string) {
  await api.put(termPath(term), { hidden: true })
}
