import type { PlaceCategory } from "./places"

// 지도 마커(DOM)와 React 화면에서 같이 쓰는 장소 종류별 아이콘
export const CATEGORY_PATHS: Record<PlaceCategory, string> = {
  카페: '<path d="M5 8h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M4 21h14M8 3v2m4-2v2"/>',
  음식점: '<path d="M7 3v7m-3-7v4a3 3 0 0 0 6 0V3M7 10v11"/><path d="M17 3c-2 2-2 6-2 9h4V3M18 12v9"/>',
  공원: '<path d="M12 3 6 11h4l-5 7h14l-5-7h4Z"/><path d="M12 18v3"/>',
  놀거리: '<path d="M8 9h8l3 9a2 2 0 0 1-3 2l-2-3h-4l-2 3a2 2 0 0 1-3-2Z"/><path d="M9 12v3m-1.5-1.5h3M15.5 13.5h.01M17 15h.01"/>',
  기타: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
}
export const svgAttrs = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'
