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
}

// 지도에 찍는 장소 하나 = 그 장소의 후기 묶음
export type PlaceSummary = PlaceInfo & {
  reviews: PlaceReview[]
  reviewCount: number
  rating: number
  hot: boolean
}

type PlaceReviewRow = {
  id: number
  place_id: string
  place_name: string
  place_address: string
  place_category: string
  lat: number
  lng: number
  kakao_url: string | null
  rating: number
  body: string
  image_path: string | null
  created_at: string
  is_mine: boolean
  is_admin_author: boolean
  author_tone: number
  likes: number
  is_liked: boolean
}

const BUCKET = "place-images"

const toCategory = (value: string): PlaceCategory =>
  (PLACE_CATEGORIES as readonly string[]).includes(value)
    ? (value as PlaceCategory)
    : "기타"

function imageUrl(path: string | null) {
  if (!path) return null
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

function toReview(row: PlaceReviewRow): PlaceReview {
  return {
    id: row.id,
    place: {
      id: row.place_id,
      name: row.place_name,
      address: row.place_address,
      category: toCategory(row.place_category),
      lat: row.lat,
      lng: row.lng,
      kakaoUrl: row.kakao_url,
    },
    rating: row.rating,
    body: row.body,
    imageUrl: imageUrl(row.image_path),
    imagePath: row.image_path,
    createdAt: row.created_at,
    time: relativeTime(row.created_at),
    isMine: row.is_mine,
    isAdminAuthor: row.is_admin_author,
    authorTone: row.author_tone,
    likes: row.likes,
    isLiked: row.is_liked,
  }
}

export async function fetchPlaceReviews() {
  const { data, error } = await supabase
    .from("place_reviews_public")
    .select("*")
    .order("created_at", { ascending: false })
  if (error) throw error
  return (data as PlaceReviewRow[]).map(toReview)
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

// 카카오에서 고른 장소를 places에 등록 (이미 있으면 그대로 둠)
async function ensurePlace(place: PlaceInfo) {
  const { error } = await supabase.from("places").upsert(
    {
      id: place.id,
      name: place.name,
      address: place.address,
      category: place.category,
      lat: place.lat,
      lng: place.lng,
      kakao_url: place.kakaoUrl,
    },
    { onConflict: "id", ignoreDuplicates: true },
  )
  if (error) throw error
}

export async function createPlaceReview(input: PlaceReviewInput) {
  // 처음 후기가 달리는 장소면 장소부터 저장
  await ensurePlace(input.place)

  const imagePath = input.image ? await uploadImage(input.image) : null
  const { error } = await supabase.from("place_reviews").insert({
    place_id: input.place.id,
    rating: input.rating,
    body: input.body,
    image_path: imagePath,
  })
  if (error) {
    if (imagePath) await supabase.storage.from(BUCKET).remove([imagePath])
    throw error
  }
}

export async function deletePlaceReview(review: PlaceReview) {
  const { error } = await supabase.from("place_reviews").delete().eq("id", review.id)
  if (error) throw error
  if (review.imagePath) await supabase.storage.from(BUCKET).remove([review.imagePath])
}

export async function likePlaceReview(reviewId: number) {
  const { error } = await supabase
    .from("place_review_likes")
    .insert({ review_id: reviewId })
  if (error && error.code !== "23505") throw error
}

export async function unlikePlaceReview(reviewId: number) {
  const { error } = await supabase
    .from("place_review_likes")
    .delete()
    .eq("review_id", reviewId)
  if (error) throw error
}

// ---------- 장소 저장 (supabase/008_saved_places.sql) ----------

export type SavedPlace = PlaceInfo & { savedAt: string }

type SavedPlaceRow = {
  created_at: string
  places: {
    id: string
    name: string
    address: string
    category: string
    lat: number
    lng: number
    kakao_url: string | null
  } | null
}

// 로그인하지 않았거나 008을 아직 실행하지 않았으면 빈 목록
export async function fetchSavedPlaces(): Promise<SavedPlace[]> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return []
  const { data, error } = await supabase
    .from("saved_places")
    .select("created_at, places(id, name, address, category, lat, lng, kakao_url)")
    .order("created_at", { ascending: false })
  if (error) return []
  return (data as unknown as SavedPlaceRow[]).flatMap((row) =>
    row.places
      ? [
          {
            id: row.places.id,
            name: row.places.name,
            address: row.places.address,
            category: toCategory(row.places.category),
            lat: row.places.lat,
            lng: row.places.lng,
            kakaoUrl: row.places.kakao_url,
            savedAt: row.created_at,
          },
        ]
      : [],
  )
}

// 후기가 없는 장소(카카오 검색 결과)도 저장할 수 있게 장소부터 등록
export async function savePlace(place: PlaceInfo) {
  await ensurePlace(place)
  const { error } = await supabase.from("saved_places").insert({ place_id: place.id })
  // 이미 저장한 장소면 그대로 둠
  if (error && error.code !== "23505") throw error
}

export async function unsavePlace(placeId: string) {
  const { error } = await supabase.from("saved_places").delete().eq("place_id", placeId)
  if (error) throw error
}

export async function fetchMyPlaceReviews() {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return []
  const { data, error } = await supabase
    .from("place_reviews_public")
    .select("*")
    .eq("is_mine", true)
    .order("created_at", { ascending: false })
  if (error) throw error
  return (data as PlaceReviewRow[]).map(toReview)
}
