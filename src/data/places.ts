import { api, signedIn } from "../lib/api"
import { supabase } from "../lib/supabase"
import { relativeTime } from "./feedPosts"

// 해방 장소: 카카오에서 고른 장소 + 해방이들이 쓴 장소 후기 (supabase/007_places.sql)

export const PLACE_CATEGORIES = ["카페", "음식점", "공원", "놀거리", "기타"] as const
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number]

export type LatLng = { lat: number; lng: number }

export type PlaceInfo = LatLng & {
  id: string
  name: string
  address: string
  category: PlaceCategory
  kakaoUrl: string | null
}

export type PlaceReview = {
  id: number
  place: PlaceInfo
  rating: number
  body: string
  imageUrl: string | null
  imagePath: string | null
  createdAt: string
  time: string
  isMine: boolean
  isAdminAuthor: boolean
  authorTone: number
  likes: number
  isLiked: boolean
  // 탈퇴한 사람이 쓴 후기 → "떠난 해방이"(회색)로 표시
  authorLeft: boolean
}

// 지도에 찍는 장소 하나 = 그 장소의 후기 묶음
export type PlaceSummary = PlaceInfo & {
  reviews: PlaceReview[]
  reviewCount: number
  rating: number
  hot: boolean
}

// 서버가 돌려주는 후기 모양 (사진 주소 imageUrl까지 채워서 옴)
type ApiPlaceReview = Omit<PlaceReview, "time">

// 후기 사진은 브라우저가 Supabase Storage에 직접 올리고, 저장 경로만 서버로 보냄
const BUCKET = "place-images"

function toReview(row: ApiPlaceReview): PlaceReview {
  return { ...row, authorLeft: row.authorLeft ?? false, time: relativeTime(row.createdAt) }
}

export async function fetchPlaceReviews() {
  const { data } = await api.get<{ reviews: ApiPlaceReview[] }>("/api/places/reviews")
  return data.reviews.map(toReview)
}

// 후기 3개 이상이거나, 2개 이상이면서 평균 별점 4.5 이상이면 인기 장소(핫핑크)
const isHot = (count: number, rating: number) =>
  count >= 3 || (count >= 2 && rating >= 4.5)

export function summarizePlaces(reviews: PlaceReview[]): PlaceSummary[] {
  const byPlace = new Map<string, PlaceReview[]>()
  for (const review of reviews) {
    const list = byPlace.get(review.place.id) ?? []
    list.push(review)
    byPlace.set(review.place.id, list)
  }
  return [...byPlace.values()].map((list) => {
    const rating = list.reduce((sum, r) => sum + r.rating, 0) / list.length
    return {
      ...list[0].place,
      reviews: list,
      reviewCount: list.length,
      rating: Math.round(rating * 10) / 10,
      hot: isHot(list.length, rating),
    }
  })
}

// 두 좌표 사이 거리(m)
export function distanceMeters(a: LatLng, b: LatLng) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

export function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters / 10) * 10}m`
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)}km`
}

// 장소 이름·주소·종류·후기 본문에 검색어가 모두 들어 있는지
export function matchesQuery(review: PlaceReview, query: string) {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = [review.place.name, review.place.address, review.place.category, review.body]
    .join(" ")
    .toLocaleLowerCase()
  return words.every((word) => text.includes(word))
}

// ---------- 쓰기 ----------

// 사진은 긴 변 1600px JPEG로 줄여서 올림 (용량 절약)
async function shrinkImage(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("image"))),
      "image/jpeg",
      0.85,
    ),
  )
}

async function uploadImage(file: File) {
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error("not signed in")
  const path = `${data.user.id}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, await shrinkImage(file), { contentType: "image/jpeg" })
  if (error) throw error
  return path
}

export type PlaceReviewInput = {
  place: PlaceInfo
  rating: number
  body: string
  image: File | null
}

// 처음 후기가 달리는 장소면 서버가 장소부터 저장함
export async function createPlaceReview(input: PlaceReviewInput) {
  const imagePath = input.image ? await uploadImage(input.image) : null
  try {
    await api.post("/api/places/reviews", {
      place: input.place,
      rating: input.rating,
      body: input.body,
      imagePath,
    })
  } catch (error) {
    // 후기 저장에 실패하면 올려 둔 사진도 지움
    if (imagePath) await supabase.storage.from(BUCKET).remove([imagePath])
    throw error
  }
}

// 붙어 있던 사진은 서버가 함께 지움
export async function deletePlaceReview(review: PlaceReview) {
  await api.delete(`/api/places/reviews/${review.id}`)
}

export async function likePlaceReview(reviewId: number) {
  await api.post(`/api/places/reviews/${reviewId}/like`)
}

export async function unlikePlaceReview(reviewId: number) {
  await api.delete(`/api/places/reviews/${reviewId}/like`)
}

// ---------- 장소 저장 ----------

export type SavedPlace = PlaceInfo & { savedAt: string }

// 로그인하지 않았거나 불러오지 못하면 빈 목록
export async function fetchSavedPlaces(): Promise<SavedPlace[]> {
  if (!(await signedIn())) return []
  try {
    const { data } = await api.get<{ places: SavedPlace[] }>("/api/places/saved")
    return data.places
  } catch {
    return []
  }
}

// 후기가 없는 장소(카카오 검색 결과)도 저장할 수 있게 서버가 장소부터 등록
export async function savePlace(place: PlaceInfo) {
  await api.post("/api/places/saved", { place })
}

export async function unsavePlace(placeId: string) {
  await api.delete(`/api/places/saved/${encodeURIComponent(placeId)}`)
}

export async function fetchMyPlaceReviews() {
  if (!(await signedIn())) return []
  const { data } = await api.get<{ reviews: ApiPlaceReview[] }>("/api/places/reviews/mine")
  return data.reviews.map(toReview)
}
