import { useMemo } from "react"
import { useNavigate } from "react-router"
import type { FeedPost } from "../data/feedPosts"
import { summarizePlaces, type PlaceReview, type SavedPlace } from "../data/places"
import type { Page } from "../types"
import { FeedCard } from "./Feed"
import { Header, MobileNav } from "./Home"
import { useListFilter } from "../lib/useListFilter"
import { ListFilter } from "./ListFilter"
import { SavedPlaceCard } from "./PlaceListCards"

const FILTERS = ["전체", "게시글", "장소"] as const

type Item =
  | { kind: "post"; at: string; post: FeedPost }
  | { kind: "place"; at: string; place: SavedPlace }

export default function Saved({
  posts,
  places,
  placeReviews,
  signedIn,
  onNavigate,
  onSelectPost,
}: {
  posts: FeedPost[]
  places: SavedPlace[]
  placeReviews: PlaceReview[]
  signedIn: boolean
  onNavigate: (page: Page) => void
  onSelectPost: (post: FeedPost) => void
}) {
  const navigate = useNavigate()
  const [filter, setFilter] = useListFilter(FILTERS)
  const summaries = useMemo(
    () => new Map(summarizePlaces(placeReviews).map((place) => [place.id, place])),
    [placeReviews],
  )

  // 전체는 저장한 시각이 최근인 순서
  const items = useMemo(() => {
    const list: Item[] = []
    if (filter !== "장소")
      for (const post of posts) list.push({ kind: "post", at: post.savedAt ?? "", post })
    if (filter !== "게시글")
      for (const place of places) list.push({ kind: "place", at: place.savedAt, place })
    return list.sort((a, b) => b.at.localeCompare(a.at))
  }, [posts, places, filter])

  const total = posts.length + places.length
  const description = !signedIn
    ? "로그인하면 저장한 글과 장소를 볼 수 있어요."
    : total === 0
      ? "아직 저장한 게 없어요. 마음에 남는 글이나 장소의 저장 버튼을 눌러보세요."
      : `게시글 ${posts.length}개, 장소 ${places.length}곳을 저장했어요.`

  const emptyText =
    filter === "게시글" ? "저장한 게시글이 없어요." : filter === "장소" ? "저장한 장소가 없어요. 해방 장소 지도에서 장소를 저장해보세요." : ""

  return (
    <div className="candidate-page page-b-white feed-page feed2-page">
      <Header active="saved" onNavigate={onNavigate} />
      <main className="feed-main feed2-main">
        <section className="feed-intro">
          <div>
            <span className="section-kicker">SAVED</span>
            <h1>저장 목록</h1>
            <p>{description}</p>
          </div>
        </section>

        {signedIn && total > 0 && (
          <ListFilter
            label="저장 목록 종류"
            values={FILTERS}
            value={filter}
            counts={[total, posts.length, places.length]}
            onChange={setFilter}
          />
        )}

        <section className="feed2-list">
          {items.map((item) =>
            item.kind === "post" ? (
              <FeedCard key={`post-${item.post.id}`} post={item.post} onSelect={onSelectPost} />
            ) : (
              <SavedPlaceCard
                key={`place-${item.place.id}`}
                place={item.place}
                summary={summaries.get(item.place.id)}
                onSelect={() => {
                  const { id, name, address, category, lat, lng, kakaoUrl } = item.place
                  navigate("/places", { state: { place: { id, name, address, category, lat, lng, kakaoUrl } } })
                }}
              />
            ),
          )}
          {signedIn && total > 0 && items.length === 0 && (
            <p className="feed-result-count list-empty">{emptyText}</p>
          )}
        </section>
      </main>
      <MobileNav active="saved" onNavigate={onNavigate} />
    </div>
  )
}
