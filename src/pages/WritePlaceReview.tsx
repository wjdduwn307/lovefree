import { useEffect, useRef, useState, type FormEvent } from "react"
import { useLocation, useNavigate } from "react-router"
import { createPlaceReview, type LatLng, type PlaceInfo } from "../data/places"
import { getMyLocation, hasKakaoKey, searchKakaoPlaces } from "../lib/kakao"
import { useIsAdmin } from "../lib/useIsAdmin"
import type { Page } from "../types"
import { AuthorName, Header, Icon, MobileNav } from "./Home"
import "./Places.css"

const MAX_BODY = 1000
const MIN_BODY = 10

export default function WritePlaceReview({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const navigate = useNavigate()
  const isAdmin = useIsAdmin()
  // 해방 장소 지도에서 '이 장소 후기 쓰기'로 오면 장소가 미리 골라져 있음
  const preset = (useLocation().state as { place?: PlaceInfo } | null)?.place ?? null
  const [place, setPlace] = useState<PlaceInfo | null>(preset)
  const [keyword, setKeyword] = useState("")
  // 어떤 검색어로 찾은 결과인지 같이 기억 (입력이 바뀌면 이전 결과는 안 보임)
  const [found, setFound] = useState<{
    query: string
    status: "loading" | "done" | "error"
    results: PlaceInfo[]
  } | null>(null)
  const [near, setNear] = useState<LatLng | null>(null)
  const [rating, setRating] = useState(0)
  const [body, setBody] = useState("")
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // 위치를 허용했으면 장소 검색 결과를 가까운 곳부터 보여줌
  useEffect(() => {
    getMyLocation().then(setNear).catch(() => {})
  }, [])

  // 미리보기 주소는 사진을 바꾸거나 페이지를 떠날 때 정리
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  const canPublish =
    Boolean(place) && rating > 0 && body.trim().length >= MIN_BODY && !submitting

  const nearRef = useRef(near)
  useEffect(() => {
    nearRef.current = near
  })
  const word = keyword.trim()

  function search(query: string) {
    setFound({ query, status: "loading", results: [] })
    searchKakaoPlaces(query, nearRef.current)
      .then((results) =>
        setFound((cur) => (cur?.query === query ? { query, status: "done", results } : cur)),
      )
      .catch(() =>
        setFound((cur) => (cur?.query === query ? { query, status: "error", results: [] } : cur)),
      )
  }

  // Enter를 안 쳐도 입력이 멈추고 0.4초 뒤에 검색
  useEffect(() => {
    if (!word || !hasKakaoKey) return
    const timer = window.setTimeout(() => search(word), 400)
    return () => window.clearTimeout(timer)
  }, [word])

  const current = found?.query === word ? found : null
  const searching = Boolean(word) && (!current || current.status === "loading")

  function pickImage(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith("image/")) {
      window.alert("사진 파일만 올릴 수 있어요.")
      return
    }
    setImage(file)
    setPreview(URL.createObjectURL(file))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canPublish || !place) return
    setSubmitting(true)
    try {
      await createPlaceReview({ place, rating, body: body.trim(), image })
      navigate("/places?tab=feed")
    } catch {
      window.alert("저장하지 못했어요. 잠시 후 다시 시도해주세요.")
      setSubmitting(false)
    }
  }

  return (
    <div className="candidate-page page-b-white member-page">
      <Header active="places" onNavigate={onNavigate} />
      <main className="member-main">
        <section className="member-intro">
          <span className="member-intro-icon">
            <Icon name="map" size={22} />
          </span>
          <div>
            <span className="section-kicker">SHARE YOUR PLACE</span>
            <h1>다녀온 데이트 장소를 알려주세요</h1>
            <p>솔직한 후기 한 편이 다른 해방이의 데이트를 도와요.</p>
          </div>
        </section>

        <form className="write-layout" onSubmit={handleSubmit}>
          <div className="editor-card">
            <div className="field-group">
              <label htmlFor="place-keyword">후기 쓸 장소</label>
              {place ? (
                <div className="place-picked">
                  <span className="place-picker-icon">
                    <Icon name="map" size={18} />
                  </span>
                  <div>
                    <strong>{place.name}</strong>
                    <small>
                      {place.category} · {place.address}
                    </small>
                  </div>
                  <button type="button" onClick={() => setPlace(null)}>
                    변경
                  </button>
                </div>
              ) : (
                <div className="place-picker">
                  <input
                    id="place-keyword"
                    placeholder={hasKakaoKey ? "장소 이름이나 주소로 검색" : "카카오 지도 키가 필요해요"}
                    disabled={!hasKakaoKey}
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return
                      // Enter를 누르면 기다리지 않고 바로 검색
                      event.preventDefault()
                      if (word && current?.status !== "done") search(word)
                    }}
                  />
                  {searching && <p className="place-picker-note">검색 중이에요…</p>}
                  {current?.status === "error" && (
                    <p className="place-picker-note">장소를 검색하지 못했어요. 잠시 후 다시 시도해주세요.</p>
                  )}
                  {current?.status === "done" && current.results.length === 0 && (
                    <p className="place-picker-note">검색 결과가 없어요. 다른 이름으로 찾아보세요.</p>
                  )}
                  {current?.status === "done" && current.results.length > 0 && (
                    <div className="place-picker-results">
                      {current.results.map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          onClick={() => {
                            setPlace(item)
                            setKeyword("")
                            setFound(null)
                          }}
                        >
                          <span className="place-picker-icon">
                            <Icon name="map" size={15} />
                          </span>
                          <span>
                            <strong>{item.name}</strong>
                            <small>
                              {item.category} · {item.address}
                            </small>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="field-group">
              <label>
                사진 <span>선택 · 최대 1장</span>
              </label>
              <div className="place-photo-input">
                {preview && image ? (
                  <div className="place-photo-preview">
                    <img src={preview} alt="올릴 사진 미리보기" />
                    <button
                      type="button"
                      onClick={() => {
                        setImage(null)
                        setPreview(null)
                      }}
                      aria-label="사진 빼기"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <label className="place-photo-add">
                    <span>+</span>
                    대표 사진 추가
                    <small>JPG, PNG</small>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      hidden
                      onChange={(event) => pickImage(event.target.files?.[0])}
                    />
                  </label>
                )}
              </div>
            </div>
            <div className="field-group">
              <label>별점</label>
              <div className="place-rating-input">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    className={rating >= star ? "active" : ""}
                    onClick={() => setRating(star)}
                    aria-label={`${star}점`}
                  >
                    ★
                  </button>
                ))}
                <span>{rating ? `${rating}.0` : "별점을 선택해주세요"}</span>
              </div>
            </div>

            <div className="field-group body-field">
              <label htmlFor="place-body">후기</label>
              <textarea
                id="place-body"
                maxLength={MAX_BODY}
                placeholder={"어떤 데이트를 했나요?\n분위기, 대화하기 좋은 자리, 방문 팁을 자유롭게 알려주세요."}
                value={body}
                onChange={(event) => setBody(event.target.value)}
              />
              <span className="character-count">
                {body.length.toLocaleString()} / 1,000
              </span>
            </div>

          </div>

          <aside className="write-side">
            <div className="identity-card">
              <div className="anonymous-avatar">
                <Icon name="heart" size={22} />
              </div>
              <div>
                <AuthorName admin={isAdmin} name="해방이" />
                <span>{isAdmin ? "관리자로 게시돼요" : "익명의 해방이로 게시돼요"}</span>
              </div>
              <Icon name="sparkle" size={18} />
            </div>
            <div className="writing-guide">
              <span className="section-kicker">A LITTLE GUIDE</span>
              <h2>좋은 장소 후기는 이렇게 써요</h2>
              <ul>
                <li>
                  <b>01</b>
                  <span>대화하기 좋은 시간대와 자리를 알려주세요.</span>
                </li>
                <li>
                  <b>02</b>
                  <span>직접 다녀온 경험을 솔직하게 적어주세요.</span>
                </li>
                <li>
                  <b>03</b>
                  <span>사진 속 다른 사람의 얼굴이나 개인정보는 가려주세요.</span>
                </li>
              </ul>
            </div>
            <div className="form-actions">
              <button className="cancel-button" type="button" onClick={() => navigate("/places?tab=feed")}>
                취소
              </button>
              <button className="primary-button publish-button" disabled={!canPublish} type="submit">
                <Icon name="pen" size={17} />
                {submitting ? " 올리는 중…" : " 후기 올리기"}
              </button>
            </div>
            <p className="publish-hint">장소, 별점, 후기 {MIN_BODY}자 이상을 채우면 올릴 수 있어요.</p>
          </aside>
        </form>
      </main>
      <MobileNav active="places" onNavigate={onNavigate} />
    </div>
  )
}
