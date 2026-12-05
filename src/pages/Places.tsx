import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { useLocation, useNavigate, useRevalidator, useSearchParams } from "react-router"
import { isSignedIn } from "../data/feedPosts"
import {
  deletePlaceReview,
  distanceMeters,
  formatDistance,
  likePlaceReview,
  matchesQuery,
  savePlace,
  summarizePlaces,
  unsavePlace,
  unlikePlaceReview,
  type LatLng,
  type PlaceInfo,
  type PlaceReview,
  type PlaceSummary,
} from "../data/places"
import {
  DEFAULT_CENTER,
  getMyLocation,
  hasKakaoKey,
  loadKakao,
  searchKakaoPlaces,
  type LocationFailure,
} from "../lib/kakao"
import { useConfirm } from "../lib/confirm"
import { usePromptLogin } from "../lib/loginPrompt"
import { useToast } from "../lib/toast"
import type { Page } from "../types"
import { AuthorName, Header, Icon, MobileNav } from "./Home"
import "./Places.css"
import { CATEGORY_PATHS, svgAttrs } from "../data/categoryIcons"
import CategoryIcon from "./CategoryIcon"

type Tab = "map" | "feed"
type KakaoSearch = { query: string; status: "loading" | "done" | "error"; results: PlaceInfo[] }
type Sort = "인기순" | "최신순" | "거리순"
const SORTS: Sort[] = ["인기순", "최신순", "거리순"]
const NEARBY_METERS = 5000
type LocationStatus = "pending" | "ok" | LocationFailure

const LOCATION_HELP: Record<LocationFailure, { title: string; body: string }> = {
  denied: {
    title: "위치 권한이 차단되어 있어요",
    body: "주소창 아이콘 → 사이트 설정 → 위치를 ‘허용’으로 바꾼 뒤 새로고침해주세요.",
  },
  unavailable: {
    title: "현재 위치를 찾지 못했어요",
    body: "Mac은 시스템 설정 → 개인정보 보호 및 보안 → 위치 서비스에서 브라우저(Chrome 등)를 켜주세요.",
  },
}

/* ---------- 작은 조각들 ---------- */

// 작성자마다 고정된 색 (작성자 ID는 모르고 색 번호만 받음)
// 탈퇴한 사람(left)의 후기는 회색
function PlaceAvatar({ tone, size = "", left = false }: { tone: number; size?: "small" | ""; left?: boolean }) {
  return (
    <span className={`place-avatar ${left ? "author-left" : `place-tone-${tone % 8}`} ${size}`} aria-hidden="true">
      해
    </span>
  )
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="place-stars" aria-label={`별점 ${rating}점`}>
      {"★".repeat(Math.round(rating))}
      <i>{"★".repeat(5 - Math.round(rating))}</i>
    </span>
  )
}

function ReviewImage({ review, alt = "" }: { review: PlaceReview; alt?: string }) {
  if (review.imageUrl) return <img src={review.imageUrl} alt={alt} loading="lazy" />
  return (
    <span className={`place-image-fallback place-fallback-${review.place.category}`}>
      <CategoryIcon category={review.place.category} size={30} />
      <b>{review.place.name}</b>
    </span>
  )
}

function PlaceLikeButton({ review, onDone }: { review: PlaceReview; onDone: () => Promise<unknown> }) {
  const promptLogin = usePromptLogin()
  const [pending, setPending] = useState<boolean | null>(null)
  const liked = pending ?? review.isLiked
  const count = pending === null ? review.likes : review.likes + (pending ? 1 : -1)

  async function toggle() {
    if (pending !== null) return
    if (!(await isSignedIn())) {
      promptLogin("로그인 후 공감할 수 있어요")
      return
    }
    const next = !liked
    setPending(next)
    try {
      if (next) await likePlaceReview(review.id)
      else await unlikePlaceReview(review.id)
      await onDone()
    } catch {
      window.alert("처리하지 못했어요. 잠시 후 다시 시도해주세요.")
    } finally {
      setPending(null)
    }
  }

  return (
    <button
      className={`place-like ${liked ? "is-liked" : ""}`}
      aria-pressed={liked}
      title={liked ? "공감 취소" : "공감하기"}
      onClick={(event) => {
        event.stopPropagation()
        toggle()
      }}
    >
      <Icon name="heart" size={17} filled={liked} /> {count}
    </button>
  )
}

// 지도의 장소 저장 (프로필 > 저장 목록 > 장소에서 다시 볼 수 있음)
export function PlaceSaveButton({
  place,
  saved: savedNow,
  onDone,
  withLabel = false,
}: {
  place: PlaceInfo
  saved: boolean
  onDone: () => Promise<unknown>
  withLabel?: boolean
}) {
  const promptLogin = usePromptLogin()
  const showToast = useToast()
  const [pending, setPending] = useState<boolean | null>(null)
  const saved = pending ?? savedNow

  async function toggle() {
    if (pending !== null) return
    if (!(await isSignedIn())) {
      promptLogin("로그인 후 장소를 저장할 수 있어요")
      return
    }
    const next = !saved
    setPending(next)
    try {
      if (next) await savePlace(place)
      else await unsavePlace(place.id)
      showToast(next ? "장소를 저장했어요. 프로필의 저장 목록에서 볼 수 있어요" : "장소 저장을 취소했어요")
      await onDone()
    } catch {
      window.alert("저장하지 못했어요. 잠시 후 다시 시도해주세요.")
    } finally {
      setPending(null)
    }
  }

  return (
    <button
      className={`place-save ${withLabel ? "with-label" : ""} ${saved ? "is-saved" : ""}`}
      aria-pressed={saved}
      aria-label={saved ? "장소 저장 취소" : "장소 저장"}
      title={saved ? "장소 저장 취소" : "장소 저장"}
      onClick={(event) => {
        event.stopPropagation()
        toggle()
      }}
    >
      <Icon name="bookmark" size={16} filled={saved} />
      {withLabel && (saved ? "저장됨" : "장소 저장")}
    </button>
  )
}

function PlaceSearch({
  value,
  onChange,
  onEnter,
}: {
  value: string
  onChange: (value: string) => void
  onEnter?: () => void
}) {
  return (
    <label className="place-search">
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === "Enter") onEnter?.()
        }}
        placeholder="장소 · 후기 검색"
        aria-label="장소, 후기 검색"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="검색어 지우기">
          ×
        </button>
      )}
      <Icon name="search" size={18} />
    </label>
  )
}

/* ---------- 카카오 지도 ---------- */

/* eslint-disable @typescript-eslint/no-explicit-any */
function KakaoMap({
  places,
  center,
  myLocation,
  selectedId,
  onSelect,
  shakeKey,
}: {
  places: PlaceSummary[]
  center: LatLng
  myLocation: LatLng | null
  selectedId: string | null
  onSelect: (id: string) => void
  shakeKey: number   // 바뀔 때마다 인기 장소(핫핑크) 마커가 한 번 흔들림
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const hotPins = useRef<HTMLElement[]>([])
  const mapRef = useRef<any>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(!hasKakaoKey)
  const onSelectRef = useRef(onSelect)
  useEffect(() => {
    onSelectRef.current = onSelect
  })

  // 지도는 한 번만 만듦
  const firstCenter = useRef(center)
  useEffect(() => {
    if (!hasKakaoKey) return
    let alive = true
    loadKakao()
      .then((kakao) => {
        if (!alive || !boxRef.current) return
        const c = firstCenter.current
        mapRef.current = new kakao.maps.Map(boxRef.current, {
          center: new kakao.maps.LatLng(c.lat, c.lng),
          level: 5,
        })
        setReady(true)
      })
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [])

  // 장소 마커 (후기 많은 인기 장소는 핫핑크)
  useEffect(() => {
    if (!ready) return
    const kakao = window.kakao
    const pins: HTMLElement[] = []
    const overlays = places.map((place) => {
      const el = document.createElement("button")
      el.type = "button"
      el.className = ["place-pin", place.hot && "hot", place.id === selectedId && "selected"]
        .filter(Boolean)
        .join(" ")
      el.setAttribute("aria-label", `${place.name} 보기`)
      el.innerHTML = `<svg width="16" height="16" ${svgAttrs}>${CATEGORY_PATHS[place.category]}</svg>${
        place.hot ? `<b>${place.reviewCount}</b>` : ""
      }`
      el.addEventListener("click", () => onSelectRef.current(place.id))
      const overlay = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(place.lat, place.lng),
        content: el,
        yAnchor: 1,
        zIndex: place.id === selectedId ? 5 : place.hot ? 3 : 2,
        clickable: true,
      })
      overlay.setMap(mapRef.current)
      if (place.hot) pins.push(el)
      return overlay
    })
    hotPins.current = pins
    return () => overlays.forEach((overlay) => overlay.setMap(null))
  }, [ready, places, selectedId])

  useEffect(() => {
    if (!shakeKey) return
    for (const el of hotPins.current) {
      el.classList.remove("shake")
      void el.offsetWidth   // 연달아 눌러도 애니메이션이 처음부터 다시 돌게
      el.classList.add("shake")
      el.addEventListener("animationend", () => el.classList.remove("shake"), { once: true })
    }
  }, [shakeKey])

  // 내 위치 (파란 점)
  useEffect(() => {
    if (!ready || !myLocation) return
    const kakao = window.kakao
    const el = document.createElement("div")
    el.className = "place-me"
    el.innerHTML = "<span></span><small>내 위치</small>"
    const overlay = new kakao.maps.CustomOverlay({
      position: new kakao.maps.LatLng(myLocation.lat, myLocation.lng),
      content: el,
      yAnchor: 0.3,
      zIndex: 1,
    })
    overlay.setMap(mapRef.current)
    return () => overlay.setMap(null)
  }, [ready, myLocation])

  // 내 위치를 처음 받거나, 장소를 고르면 그쪽으로 이동
  useEffect(() => {
    if (!ready) return
    mapRef.current.panTo(new window.kakao.maps.LatLng(center.lat, center.lng))
  }, [ready, center])

  if (failed) {
    return (
      <div className="place-map-fallback">
        <div className="place-map-grid" />
        <p>
          <Icon name="map" size={22} />
          <strong>지도를 불러오지 못했어요</strong>
          <span>
            {hasKakaoKey
              ? "카카오 디벨로퍼스에 이 사이트 주소가 등록되어 있는지 확인해주세요."
              : "카카오 지도 키(VITE_KAKAO_MAP_KEY)를 설정하면 실제 지도가 보여요."}
          </span>
        </p>
      </div>
    )
  }
  return <div className="place-kakao-map" ref={boxRef} />
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* ---------- 지도 탭 ---------- */

function MapTab({
  places,
  query,
  myLocation,
  locationStatus,
  selectedId,
  onSelect,
  onOpenReview,
  onLocate,
  onWriteAt,
  savedPlaceIds,
  onRefresh,
  extraPlace,
  kakaoSearch,
  onPickKakao,
}: {
  places: PlaceSummary[]
  query: string
  myLocation: LatLng | null
  locationStatus: LocationStatus
  selectedId: string | null
  onSelect: (id: string | null) => void
  onOpenReview: (review: PlaceReview) => void
  onLocate: () => void
  onWriteAt: (place: PlaceInfo) => void
  savedPlaceIds: Set<string>
  onRefresh: () => Promise<unknown>
  extraPlace: PlaceSummary | null   // 검색으로 고른, 지금 목록에 없는 장소 (후기 없는 곳 포함)
  kakaoSearch: KakaoSearch | null
  onPickKakao: (place: PlaceInfo) => void
}) {
  const [showPopular, setShowPopular] = useState(true)
  const [shakeKey, setShakeKey] = useState(0)
  // 검색어를 입력하면 닫아 둔 결과 패널을 다시 열어서 바로 보이게
  const [lastQuery, setLastQuery] = useState(query)
  if (query !== lastQuery) {
    setLastQuery(query)
    if (query.trim()) setShowPopular(true)
  }
  const mapPlaces = useMemo(
    () => (extraPlace && !places.some((place) => place.id === extraPlace.id) ? [...places, extraPlace] : places),
    [places, extraPlace],
  )
  const selected = mapPlaces.find((place) => place.id === selectedId) ?? null
  const base = myLocation ?? DEFAULT_CENTER
  const distanceOf = (place: LatLng) => (myLocation ? formatDistance(distanceMeters(myLocation, place)) : null)

  // 검색 중이면 검색 결과, 아니면 내 근처(5km)에서 후기 많은 순
  const searching = query.trim().length > 0
  const panelPlaces = useMemo(() => {
    const byPopularity = (a: PlaceSummary, b: PlaceSummary) =>
      b.reviewCount - a.reviewCount || b.rating - a.rating
    if (searching) return [...places].sort(byPopularity).slice(0, 5)
    const nearby = places.filter((place) => distanceMeters(base, place) <= NEARBY_METERS)
    return [...(nearby.length ? nearby : places)].sort(byPopularity).slice(0, 3)
  }, [places, searching, base])

  const kakaoResults = useMemo(() => {
    if (!kakaoSearch) return []
    const listed = new Set(panelPlaces.map((place) => place.id))
    return kakaoSearch.results.filter((place) => !listed.has(place.id)).slice(0, 15)
  }, [kakaoSearch, panelPlaces])
  const reviewCountOf = (id: string) => places.find((place) => place.id === id)?.reviewCount ?? 0

  const center = useMemo(
    () => (selected ? { lat: selected.lat, lng: selected.lng } : base),
    [selected, base],
  )

  return (
    <section className="place-map-section">
      <div className="place-map">
        <KakaoMap
          places={mapPlaces}
          center={center}
          myLocation={myLocation}
          selectedId={selectedId}
          onSelect={onSelect}
          shakeKey={shakeKey}
        />

        <div className="place-locate-box">
          <button className="place-locate" onClick={onLocate}>
            <span className="place-locate-dot" />
            {locationStatus === "pending" ? "위치 찾는 중…" : "내 위치"}
          </button>
          {(locationStatus === "denied" || locationStatus === "unavailable") && (
            <div className="place-locate-help" role="status">
              <strong>{LOCATION_HELP[locationStatus].title}</strong>
              <span>{LOCATION_HELP[locationStatus].body}</span>
              <small>지금은 서울 성수동 기준으로 보여드려요.</small>
            </div>
          )}
        </div>

        <div className="place-legend">
          <span>
            <i className="hot" /> 후기 많거나 별점 높은 인기 장소
          </span>
          <span>
            <i /> 후기가 있는 장소
          </span>
        </div>

        {!selected && !showPopular && (
          <button
            className="place-panel-reopen"
            onClick={() => {
              setShowPopular(true)
              setShakeKey((key) => key + 1)
            }}
            aria-label={searching ? "검색 결과 보기" : "내 근처 인기 장소 보기"}
            title={searching ? "검색 결과 보기" : "내 근처 인기 장소"}
          >
            {/* 불꽃 = 인기 장소 */}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 22c4 0 7-2.8 7-7 0-3-1.6-5.4-3.6-7.4.2 2-.6 3.4-1.9 4C13.9 8.4 12.6 5 9.5 2.5 9.8 6 7.6 8.3 6.3 10.2 5.5 11.4 5 12.9 5 15c0 4.2 3 7 7 7Z" />
            </svg>
            {panelPlaces.length > 0 && <b>{panelPlaces.length}</b>}
          </button>
        )}

        {!selected && showPopular && (
          <aside className="place-popular-panel">
            <div className="place-panel-heading">
              <h2>{searching ? `‘${query.trim()}’ 검색 결과` : "내 근처 인기 장소"}</h2>
              <button className="place-panel-close" onClick={() => setShowPopular(false)} aria-label="닫기">
                ×
              </button>
            </div>
            <div className="place-panel-scroll">
            {searching && <h3 className="place-panel-sub">후기가 있는 장소</h3>}
            {panelPlaces.length === 0 ? (
              <p className="place-panel-empty">
                {searching ? "후기가 달린 장소 중에는 없어요." : "아직 후기가 달린 장소가 없어요."}
              </p>
            ) : (
              <div className="place-popular-list">
                {panelPlaces.map((place, index) => {
                  const cover = place.reviews.find((review) => review.imageUrl) ?? place.reviews[0]
                  return (
                    <button key={place.id} onClick={() => onSelect(place.id)}>
                      <span className={`place-popular-rank ${index === 0 ? "top" : ""}`}>{index + 1}</span>
                      <span className="place-popular-thumb">
                        <ReviewImage review={cover} />
                      </span>
                      <span className="place-popular-copy">
                        <strong>{place.name}</strong>
                        <small>
                          {place.category}
                          {distanceOf(place) && ` · ${distanceOf(place)}`}
                        </small>
                        <b>
                          ★ {place.rating.toFixed(1)} · 후기 {place.reviewCount}
                        </b>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {/* 후기가 없어도 카카오맵에 있는 장소는 모두 검색 */}
            {searching && (
              <>
                <h3 className="place-panel-sub">카카오맵 검색 결과</h3>
                {!kakaoSearch || kakaoSearch.status === "loading" ? (
                  <p className="place-panel-empty">카카오맵에서 찾는 중…</p>
                ) : kakaoSearch.status === "error" ? (
                  <p className="place-panel-empty">카카오맵 검색을 하지 못했어요. 잠시 후 다시 시도해주세요.</p>
                ) : kakaoResults.length === 0 ? (
                  <p className="place-panel-empty">카카오맵에서도 찾지 못했어요.</p>
                ) : (
                  <div className="place-kakao-list">
                    {kakaoResults.map((place) => (
                      <button key={place.id} onClick={() => onPickKakao(place)}>
                        <span className={`place-kakao-thumb place-fallback-${place.category}`} aria-hidden="true">
                          <CategoryIcon category={place.category} size={16} />
                        </span>
                        <span className="place-popular-copy">
                          <strong>{place.name}</strong>
                          <small>
                            {place.category}
                            {distanceOf(place) && ` · ${distanceOf(place)}`}
                          </small>
                          <small className="place-kakao-address">{place.address}</small>
                        </span>
                        {reviewCountOf(place.id) > 0 && <b>후기 {reviewCountOf(place.id)}</b>}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            </div>
          </aside>
        )}

        {selected && (
          <aside className="place-selected-panel">
            <div className="place-selected-head">
              <div>
                <span className="place-category-chip">
                  <CategoryIcon category={selected.category} size={13} />
                  {selected.category}
                </span>
                <h2>{selected.name}</h2>
                <p>
                  {selected.address}
                  {distanceOf(selected) && ` · 내 위치에서 ${distanceOf(selected)}`}
                </p>
              </div>
              <div className="place-selected-actions">
                <PlaceSaveButton place={selected} saved={savedPlaceIds.has(selected.id)} onDone={onRefresh} />
                <button className="place-panel-close" onClick={() => onSelect(null)} aria-label="닫기">
                  ×
                </button>
              </div>
            </div>
            <div className="place-selected-stats">
              {selected.reviewCount > 0 ? (
                <>
                  <strong>★ {selected.rating.toFixed(1)}</strong>
                  <span>후기 {selected.reviewCount}개</span>
                </>
              ) : (
                <span>아직 후기가 없어요</span>
              )}
              {selected.kakaoUrl && (
                <a href={selected.kakaoUrl} target="_blank" rel="noreferrer">
                  카카오맵에서 보기
                </a>
              )}
            </div>
            <div className="place-selected-reviews">
              {selected.reviewCount === 0 && (
                <p className="place-selected-empty">
                  해방이들이 아직 다녀오지 않은 곳이에요.
                  <br />
                  다녀왔다면 첫 후기를 남겨주세요.
                </p>
              )}
              {selected.reviews.map((review) => (
                <button className="place-mini-review" key={review.id} onClick={() => onOpenReview(review)}>
                  <PlaceAvatar tone={review.authorTone} size="small" left={review.authorLeft} />
                  <span>
                    <span className="place-mini-meta">
                      <AuthorName admin={review.isAdminAuthor} name="해방이" left={review.authorLeft} />
                      <Stars rating={review.rating} />
                      <small>{review.time}</small>
                    </span>
                    <span className="place-mini-body">{review.body}</span>
                  </span>
                  {review.imageUrl && <img src={review.imageUrl} alt="" loading="lazy" />}
                </button>
              ))}
            </div>
            <button className="place-write-here" onClick={() => onWriteAt(selected)}>
              <Icon name="pen" size={16} /> 이 장소 후기 쓰기
            </button>
          </aside>
        )}
      </div>
    </section>
  )
}

/* ---------- 장소 후기 탭 (크림 스타일 그리드) ---------- */

function FeedTab({
  reviews,
  sort,
  onSort,
  myLocation,
  onOpenReview,
  onRefresh,
}: {
  reviews: PlaceReview[]
  sort: Sort
  onSort: (sort: Sort) => void
  myLocation: LatLng | null
  onOpenReview: (review: PlaceReview) => void
  onRefresh: () => Promise<unknown>
}) {
  const sorted = useMemo(() => {
    const list = [...reviews]
    if (sort === "인기순") list.sort((a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt))
    else if (sort === "거리순" && myLocation)
      list.sort((a, b) => distanceMeters(myLocation, a.place) - distanceMeters(myLocation, b.place))
    return list
  }, [reviews, sort, myLocation])

  return (
    <section className="place-feed-section">
      <div className="place-sort">
        {SORTS.map((item) => (
          <button key={item} className={sort === item ? "active" : ""} onClick={() => onSort(item)}>
            {item}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <div className="place-feed-empty">
          <Icon name="map" size={24} />
          <strong>아직 장소 후기가 없어요</strong>
          <span>다녀온 데이트 장소를 처음으로 소개해주세요.</span>
        </div>
      ) : (
        <div className="place-grid">
          {sorted.map((review) => (
            <article className="place-card" key={review.id}>
              <button
                className="place-card-image"
                onClick={() => onOpenReview(review)}
                aria-label={`${review.place.name} 후기 보기`}
              >
                <ReviewImage review={review} alt={`${review.place.name} 사진`} />
                <span className="place-card-chip">
                  <CategoryIcon category={review.place.category} size={12} />
                  {review.place.category}
                </span>
              </button>
              <div className="place-card-author">
                <PlaceAvatar tone={review.authorTone} left={review.authorLeft} />
                <AuthorName admin={review.isAdminAuthor} name="해방이" left={review.authorLeft} />
                <PlaceLikeButton review={review} onDone={onRefresh} />
              </div>
              <button className="place-card-copy" onClick={() => onOpenReview(review)}>
                <span className="place-card-name">
                  <strong>{review.place.name}</strong>
                  <b>★ {review.rating}</b>
                  {myLocation && <small>{formatDistance(distanceMeters(myLocation, review.place))}</small>}
                </span>
                <span className="place-card-body">{review.body}</span>
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

/* ---------- 후기 크게 보기 ---------- */

function ReviewModal({
  review,
  myLocation,
  onClose,
  onShowOnMap,
  onRefresh,
  saved,
}: {
  review: PlaceReview
  saved: boolean
  myLocation: LatLng | null
  onClose: () => void
  onShowOnMap: () => void
  onRefresh: () => Promise<unknown>
}) {
  const [busy, setBusy] = useState(false)
  const confirm = useConfirm()
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => event.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  async function remove() {
    if (!(await confirm({ title: "이 장소 후기를 삭제할까요?", confirmLabel: "삭제" }))) return
    setBusy(true)
    try {
      await deletePlaceReview(review)
      onClose()
      await onRefresh()
    } catch {
      window.alert("삭제하지 못했어요. 잠시 후 다시 시도해주세요.")
      setBusy(false)
    }
  }

  return (
    <div className="place-modal" role="dialog" aria-modal="true" onClick={onClose}>
      <article className="place-modal-card" onClick={(event) => event.stopPropagation()}>
        <div className="place-modal-image">
          <ReviewImage review={review} alt={`${review.place.name} 사진`} />
        </div>
        <div className="place-modal-content">
          <button className="place-modal-close" onClick={onClose} aria-label="닫기">
            ×
          </button>
          <div className="place-card-author">
            <PlaceAvatar tone={review.authorTone} left={review.authorLeft} />
            <AuthorName admin={review.isAdminAuthor} name="해방이" left={review.authorLeft} />
            <small>{review.time}</small>
          </div>
          <div className="place-modal-place">
            <span className="place-category-chip">
              <CategoryIcon category={review.place.category} size={13} />
              {review.place.category}
            </span>
            <h2>{review.place.name}</h2>
            <p>
              {review.place.address}
              {myLocation && ` · ${formatDistance(distanceMeters(myLocation, review.place))}`}
            </p>
            <Stars rating={review.rating} />
          </div>
          <p className="place-modal-body">{review.body}</p>
          <div className="place-modal-actions">
            <PlaceLikeButton review={review} onDone={onRefresh} />
            <PlaceSaveButton place={review.place} saved={saved} onDone={onRefresh} withLabel />
            <button onClick={onShowOnMap}>
              <Icon name="map" size={16} /> 지도에서 보기
            </button>
            {review.isMine && (
              <button className="danger" disabled={busy} onClick={remove}>
                삭제
              </button>
            )}
          </div>
        </div>
      </article>
    </div>
  )
}

/* ---------- 페이지 ---------- */

export default function Places({
  reviews,
  savedPlaceIds: savedIdList,
  onNavigate,
}: {
  reviews: PlaceReview[]
  savedPlaceIds: string[]
  onNavigate: (page: Page) => void
}) {
  const revalidator = useRevalidator()
  const refresh = () => revalidator.revalidate()
  const navigate = useNavigate()
  const promptLogin = usePromptLogin()
  const savedPlaceIds = useMemo(() => new Set(savedIdList), [savedIdList])
  // 홈의 인기 장소·저장한 장소를 눌러 들어오면 그 장소를, 내가 쓴 장소 후기면 그 후기를 바로 열어 둠
  // place: 후기가 없을 수도 있는 장소(저장 목록 등)는 장소 정보를 같이 받아서 지도에 띄움
  const entry = useLocation().state as { placeId?: string; reviewId?: number; place?: PlaceInfo } | null
  const initialPlaceId = entry?.place?.id ?? entry?.placeId ?? null
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get("tab") === "feed" ? "feed" : "map"
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<Sort>("인기순")
  const [selectedId, setSelectedId] = useState<string | null>(initialPlaceId)
  const [openId, setOpenId] = useState<number | null>(entry?.reviewId ?? null)
  const [myLocation, setMyLocation] = useState<LatLng | null>(null)
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("pending")

  function applyLocation(request: Promise<LatLng>) {
    request
      .then((location) => {
        setMyLocation(location)
        setLocationStatus("ok")
      })
      .catch((failure: LocationFailure) => setLocationStatus(failure))
  }
  function locate() {
    setLocationStatus("pending")
    applyLocation(getMyLocation())
  }
  // 들어오자마자 위치 권한을 물어봄 (거절하면 성수동 기준 + 지도 위에 해결 방법 안내)
  useEffect(() => {
    applyLocation(getMyLocation())
  }, [])

  const matched = useMemo(() => reviews.filter((review) => matchesQuery(review, query)), [reviews, query])
  // 검색어가 후기 하나에만 맞아도 그 장소의 후기는 전부 보여줌
  const places = useMemo(() => {
    const ids = new Set(matched.map((review) => review.place.id))
    return summarizePlaces(reviews).filter((place) => ids.has(place.id))
  }, [reviews, matched])
  const openReview = reviews.find((review) => review.id === openId) ?? null

  // 검색으로 고른 장소. 후기가 있으면 그 묶음을, 없으면 후기 0개짜리로
  const [externalPlace, setExternalPlace] = useState<PlaceInfo | null>(entry?.place ?? null)
  const extraPlace = useMemo<PlaceSummary | null>(() => {
    if (!externalPlace) return null
    return (
      summarizePlaces(reviews).find((place) => place.id === externalPlace.id) ?? {
        ...externalPlace,
        reviews: [],
        reviewCount: 0,
        rating: 0,
        hot: false,
      }
    )
  }, [externalPlace, reviews])

  // 지도 탭에서 검색하면 카카오맵 장소도 같이 찾음 (입력이 멈추고 0.4초 뒤)
  const [kakaoSearch, setKakaoSearch] = useState<KakaoSearch | null>(null)
  const nearRef = useRef(myLocation)
  useEffect(() => {
    nearRef.current = myLocation
  })
  const trimmed = query.trim()
  useEffect(() => {
    if (tab !== "map" || !trimmed || !hasKakaoKey) return
    const timer = window.setTimeout(() => {
      setKakaoSearch({ query: trimmed, status: "loading", results: [] })
      searchKakaoPlaces(trimmed, nearRef.current)
        .then((results) => setKakaoSearch((cur) => (cur?.query === trimmed ? { query: trimmed, status: "done", results } : cur)))
        .catch(() => setKakaoSearch((cur) => (cur?.query === trimmed ? { query: trimmed, status: "error", results: [] } : cur)))
    }, 400)
    return () => window.clearTimeout(timer)
  }, [tab, trimmed])
  const currentKakao = kakaoSearch?.query === trimmed ? kakaoSearch : null

  function pickKakao(place: PlaceInfo) {
    setExternalPlace(place)
    setSelectedId(place.id)
  }

  function setTab(next: Tab) {
    setParams(next === "feed" ? { tab: "feed" } : {}, { replace: true })
  }
  function changeSort(next: Sort) {
    setSort(next)
    if (next === "거리순" && !myLocation) locate()
  }
  // 지도에서 고른 장소로 바로 후기 쓰기 (장소 선택이 채워진 채로 열림)
  async function writeAt(place: PlaceInfo) {
    if (!(await isSignedIn())) {
      promptLogin("로그인 후 장소 후기를 쓸 수 있어요", "/places/write")
      return
    }
    const { id, name, address, category, lat, lng, kakaoUrl } = place
    navigate("/places/write", { state: { place: { id, name, address, category, lat, lng, kakaoUrl } } })
  }
  // 지도에서 장소를 열어 둔 채 입력해도 검색 결과가 보이게 장소 패널은 닫음
  function changeQuery(next: string) {
    setQuery(next)
    if (tab === "map" && next.trim()) setSelectedId(null)
  }
  function searchEnter() {
    if (tab !== "map") return
    if (places[0]) setSelectedId(places[0].id)
    else if (currentKakao?.results[0]) pickKakao(currentKakao.results[0])
  }

  return (
    <div className="candidate-page places-page">
      <Header active="places" onNavigate={onNavigate} />
      <main className="places-main">
        <div className="places-topbar">
          <nav className="places-tabs" aria-label="해방 장소 보기">
            <button className={tab === "map" ? "active" : ""} onClick={() => setTab("map")}>
              지도
            </button>
            <button className={tab === "feed" ? "active" : ""} onClick={() => setTab("feed")}>
              장소 후기
            </button>
          </nav>
          <PlaceSearch value={query} onChange={changeQuery} onEnter={searchEnter} />
        </div>

        {tab === "map" ? (
          <MapTab
            places={places}
            query={query}
            myLocation={myLocation}
            locationStatus={locationStatus}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onOpenReview={(review) => setOpenId(review.id)}
            onLocate={() => {
              setSelectedId(null)
              locate()
            }}
            onWriteAt={writeAt}
            savedPlaceIds={savedPlaceIds}
            onRefresh={refresh}
            extraPlace={extraPlace}
            kakaoSearch={currentKakao}
            onPickKakao={pickKakao}
          />
        ) : (
          <FeedTab
            reviews={matched}
            sort={sort}
            onSort={changeSort}
            myLocation={myLocation}
            onOpenReview={(review) => setOpenId(review.id)}
            onRefresh={refresh}
          />
        )}

        {tab === "feed" && (
          <button className="place-write-fab" onClick={() => onNavigate("placeWrite")}>
            <Icon name="pen" size={17} /> 장소 후기 작성
          </button>
        )}
      </main>

      {openReview && (
        <ReviewModal
          review={openReview}
          saved={savedPlaceIds.has(openReview.place.id)}
          myLocation={myLocation}
          onClose={() => setOpenId(null)}
          onShowOnMap={() => {
            setOpenId(null)
            setSelectedId(openReview.place.id)
            setTab("map")
          }}
          onRefresh={refresh}
        />
      )}
      <MobileNav active="places" onNavigate={onNavigate} />
    </div>
  )
}
