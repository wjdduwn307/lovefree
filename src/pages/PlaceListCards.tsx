import type { PlaceInfo, PlaceReview, PlaceSummary } from "../data/places"
import { Icon } from "./Home"
import CategoryIcon from "./CategoryIcon"
import { Stars } from "./Places"

function Thumb({ place, imageUrl }: { place: PlaceInfo; imageUrl: string | null }) {
  return (
    <span className={`place-list-thumb place-fallback-${place.category}`}>
      {imageUrl ? <img src={imageUrl} alt="" loading="lazy" /> : <CategoryIcon category={place.category} size={22} />}
    </span>
  )
}

// 저장 목록의 장소 한 줄
export function SavedPlaceCard({
  place,
  summary,
  onSelect,
}: {
  place: PlaceInfo
  summary: PlaceSummary | undefined
  onSelect: () => void
}) {
  const cover = summary?.reviews.find((review) => review.imageUrl)?.imageUrl ?? null
  return (
    <button className="feed2-card place-list-card" onClick={onSelect}>
      <Thumb place={place} imageUrl={cover} />
      <div className="feed2-card-content">
        <div className="feed2-meta">
          <span className="place-list-kind">장소</span>
          <span>{place.category}</span>
        </div>
        <h2>{place.name}</h2>
        <p>{place.address}</p>
        <div className="feed2-stats">
          {summary ? (
            <>
              <span className="place-list-rating">★ {summary.rating.toFixed(1)}</span>
              <span>
                <Icon name="chat" size={16} /> 후기 {summary.reviewCount}
              </span>
            </>
          ) : (
            <span>아직 후기가 없어요</span>
          )}
        </div>
      </div>
      <Icon name="arrow" size={19} />
    </button>
  )
}

// 내가 쓴 장소 후기 한 줄
export function MyPlaceReviewCard({
  review,
  onSelect,
}: {
  review: PlaceReview
  onSelect: () => void
}) {
  return (
    <button className="feed2-card place-list-card" onClick={onSelect}>
      <Thumb place={review.place} imageUrl={review.imageUrl} />
      <div className="feed2-card-content">
        <div className="feed2-meta">
          <span className="place-list-kind">장소 후기</span>
          <time>{review.time}</time>
          <span>{review.place.category}</span>
        </div>
        <h2>{review.place.name}</h2>
        <p>{review.body.split("\n")[0]}</p>
        <div className="feed2-stats">
          <Stars rating={review.rating} />
          <span>
            <Icon name="heart" size={16} filled={review.isLiked} /> {review.likes}
          </span>
        </div>
      </div>
      <Icon name="arrow" size={19} />
    </button>
  )
}
