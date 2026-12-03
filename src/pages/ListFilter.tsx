// 저장 목록 · 내가 쓴 글의 전체/게시글/장소 필터 칩
export function ListFilter<T extends string>({
  values,
  value,
  counts,
  onChange,
  label,
}: {
  values: readonly T[]
  value: T
  counts: number[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="feed-toolbar">
      <div className="feed-categories" aria-label={label}>
        {values.map((item, index) => (
          <button
            className={value === item ? "selected" : ""}
            key={item}
            aria-pressed={value === item}
            onClick={() => onChange(item)}
          >
            {item} {counts[index]}
          </button>
        ))}
      </div>
    </div>
  )
}
