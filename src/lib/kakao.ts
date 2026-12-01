import type { LatLng, PlaceCategory, PlaceInfo } from "../data/places"

// 카카오 지도 JavaScript SDK (지도 + 장소 검색)
// .env.local에 VITE_KAKAO_MAP_KEY=<JavaScript 키>를 넣고, 카카오 디벨로퍼스 → 앱 → 플랫폼 → Web에
// http://localhost:5173, http://localhost:5174, https://lovefree.vercel.app 을 등록해야 지도가 뜸

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    kakao: any
  }
}

const KEY = import.meta.env.VITE_KAKAO_MAP_KEY as string | undefined
export const hasKakaoKey = Boolean(KEY)

let loading: Promise<any> | null = null
export function loadKakao(): Promise<any> {
  if (!KEY) return Promise.reject(new Error("no kakao key"))
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KEY}&libraries=services&autoload=false`
    script.onload = () => window.kakao.maps.load(() => resolve(window.kakao))
    script.onerror = () => {
      loading = null
      reject(new Error("kakao sdk"))
    }
    document.head.appendChild(script)
  })
  return loading
}

// 서울 성수동 (위치를 허용하지 않았을 때의 기본 위치)
export const DEFAULT_CENTER: LatLng = { lat: 37.5446, lng: 127.0559 }

// denied: 브라우저에서 이 사이트 위치를 차단함 (한 번 차단하면 다시 묻지 않음)
// unavailable: Mac/Windows 설정에서 브라우저의 위치 서비스가 꺼져 있거나 위치를 못 찾음
export type LocationFailure = "denied" | "unavailable"

export function getMyLocation(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject("unavailable" satisfies LocationFailure)
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (error) => reject((error.code === error.PERMISSION_DENIED ? "denied" : "unavailable") satisfies LocationFailure),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    )
  })
}

function toCategory(groupCode: string, categoryName: string): PlaceCategory {
  if (categoryName.includes("공원")) return "공원"
  if (groupCode === "CE7") return "카페"
  if (groupCode === "FD6") return "음식점"
  if (
    groupCode === "AT4" ||
    groupCode === "CT1" ||
    /오락|테마파크|공방|체험|방탈출|볼링|노래|전시|영화/.test(categoryName)
  )
    return "놀거리"
  return "기타"
}

// 장소 이름이나 주소로 검색 (내 위치를 주면 가까운 곳부터)
export async function searchKakaoPlaces(
  keyword: string,
  near?: LatLng | null,
): Promise<PlaceInfo[]> {
  const kakao = await loadKakao()
  const places = new kakao.maps.services.Places()
  return new Promise((resolve, reject) => {
    places.keywordSearch(
      keyword,
      (data: any[], status: string) => {
        if (status === kakao.maps.services.Status.ZERO_RESULT) return resolve([])
        if (status !== kakao.maps.services.Status.OK) return reject(new Error(status))
        resolve(
          data.map((item) => ({
            id: String(item.id),
            name: item.place_name,
            address: item.road_address_name || item.address_name,
            category: toCategory(item.category_group_code, item.category_name ?? ""),
            lat: Number(item.y),
            lng: Number(item.x),
            kakaoUrl: item.place_url || null,
          })),
        )
      },
      near
        ? { location: new kakao.maps.LatLng(near.lat, near.lng), sort: kakao.maps.services.SortBy.DISTANCE }
        : undefined,
    )
  })
}

// 지도 화면 가운데 좌표 → "서울 성동구 성수동" 같은 동네 이름
export async function regionName(at: LatLng): Promise<string | null> {
  const kakao = await loadKakao()
  const geocoder = new kakao.maps.services.Geocoder()
  return new Promise((resolve) => {
    geocoder.coord2RegionCode(at.lng, at.lat, (result: any[], status: string) => {
      if (status !== kakao.maps.services.Status.OK) return resolve(null)
      const region = result.find((r) => r.region_type === "H") ?? result[0]
      resolve(
        [region.region_1depth_name, region.region_2depth_name, region.region_3depth_name]
          .filter(Boolean)
          .join(" "),
      )
    })
  })
}
