import { useMemo } from "react"
import { useNavigate } from "react-router"
import type { FeedPost } from "../data/feedPosts"
import type { PlaceReview } from "../data/places"
import type { Page } from "../types"
import { FeedCard } from "./Feed"
import { Header, Icon, MobileNav } from "./Home"
import { useListFilter } from "../lib/useListFilter"
import { ListFilter } from "./ListFilter"
import { MyPlaceReviewCard } from "./PlaceListCards"

const FILTERS = ["전체", "게시글", "장소 후기"] as const

type Item =
  | { kind: "post"; at: string; post: FeedPost }
  | { kind: "review"; at: string; review: PlaceReview }

export default function MyPosts({
  posts,
  placeReviews,
  signedIn,
  onNavigate,
  onSelectPost,
}: {
  posts: FeedPost[]
  placeReviews: PlaceReview[]
  signedIn: boolean
  onNavigate: (page: Page) => void
  onSelectPost: (post: FeedPost) => void
}) {
  const navigate = useNavigate()
  const [filter, setFilter] = useListFilter(FILTERS)

  // 전체는 쓴 시각이 최근인 순서
  const items = useMemo(() => {
    const list: Item[] = []
    if (filter !== "장소 후기")
      for (const post of posts) list.push({ kind: "post", at: post.createdAt, post })
    if (filter !== "게시글")
      for (const review of placeReviews) list.push({ kind: "review", at: review.createdAt, review })
    return list.sort((a, b) => b.at.localeCompare(a.at))
  }, [posts, placeReviews, filter])

  const total = posts.length + placeReviews.length
  const description = !signedIn
    ? "로그인하면 내가 쓴 글을 볼 수 있어요."
    : total === 0
      ? "아직 쓴 글이 없어요."
      : `고민 ${posts.length}개, 장소 후기 ${placeReviews.length}개를 나눴어요.`

  const writingPlace = filter === "장소 후기"
  const emptyText = writingPlace ? "아직 쓴 장소 후기가 없어요." : "아직 쓴 게시글이 없어요."

  return (
    <div className="candidate-page page-b-white feed-page feed2-page">
      <Header active="myPosts" onNavigate={onNavigate} />
      <main className="feed-main feed2-main">
        <section className="feed-intro">
          <div>
            <span className="section-kicker">MY STORIES</span>
            <h1>내가 쓴 글</h1>
            <p>{description}</p>
          </div>
          <button
            className="primary-button"
            onClick={() => onNavigate(writingPlace ? "placeWrite" : "write")}
          >
            <Icon name="pen" size={18} /> {writingPlace ? "장소 후기 쓰기" : "고민 나누기"}
          </button>
        </section>

        {signedIn && total > 0 && (
          <ListFilter
            label="내가 쓴 글 종류"
            values={FILTERS}
            value={filter}
            counts={[total, posts.length, placeReviews.length]}
            onChange={setFilter}
          />
        )}

        <section className="feed2-list">
          {items.map((item) =>
            item.kind === "post" ? (
              <FeedCard key={`post-${item.post.id}`} post={item.post} onSelect={onSelectPost} />
            ) : (
              <MyPlaceReviewCard
                key={`review-${item.review.id}`}
                review={item.review}
                onSelect={() =>
                  navigate("/places?tab=feed", { state: { reviewId: item.review.id } })
                }
              />
            ),
          )}
          {signedIn && total > 0 && items.length === 0 && (
            <p className="feed-result-count list-empty">{emptyText}</p>
          )}
        </section>
      </main>
      <MobileNav active="myPosts" onNavigate={onNavigate} />
    </div>
  )
}
