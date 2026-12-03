import { CATEGORY_PATHS } from "../data/categoryIcons"
import type { PlaceCategory } from "../data/places"

export default function CategoryIcon({ category, size = 18 }: { category: PlaceCategory; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: CATEGORY_PATHS[category] }}
    />
  )
}
