import { useSearchParams } from "react-router"

// 저장 목록 · 내가 쓴 글의 전체/게시글/장소 필터. 주소(?type=)에 남겨서 뒤로 가기해도 유지
export function useListFilter<T extends string>(values: readonly T[]) {
  const [params, setParams] = useSearchParams()
  const raw = params.get("type")
  const index = raw === "post" ? 1 : raw === "place" ? 2 : 0
  const value = values[index]
  const setValue = (next: T) => {
    const nextIndex = values.indexOf(next)
    setParams(nextIndex === 1 ? { type: "post" } : nextIndex === 2 ? { type: "place" } : {}, {
      replace: true,
    })
  }
  return [value, setValue] as const
}
