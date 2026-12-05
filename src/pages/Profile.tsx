import { useEffect, useState, type FormEvent } from "react"
import { fetchMyCafeProfile, type CafeProfile } from "../data/cafe"
import {
  isSignedIn,
  saveMyProfile,
  type MyProfile,
  type RelationshipStatus,
} from "../data/feedPosts"
import {
  formatRelationship,
  MAX_MONTHS,
  MAX_YEARS,
  parseRelationship,
} from "../lib/relationship"
import { deleteAccount } from "../data/account"
import { ApiError } from "../lib/api"
import { supabase } from "../lib/supabase"
import { useConfirm } from "../lib/confirm"
import { useToast } from "../lib/toast"
import { useIsAdmin } from "../lib/useIsAdmin"
import { useSession } from "../lib/useSession"
import type { Page } from "../types"
import { Header, Icon, MobileNav } from "./Home"
import LoginModal from "./LoginModal"

type ScreenProps = {
  profile: MyProfile | null
  onNavigate: (page: Page) => void
}

const avatarThemes = ["coral", "blue", "violet", "mint"]
const NONE = "선택 안 함"
const genderOptions = [NONE, "여성", "남성", "기타"]
const statusOptions: RelationshipStatus[] = ["솔로", "커플", "부부"]

// 숫자만 남기고 최댓값을 넘지 않게 함
function toNumberText(value: string, max: number) {
  const digits = value.replace(/\D/g, "").slice(0, 2)
  if (!digits) return ""
  return String(Math.min(Number(digits), max))
}

// 같은 사용자 ID는 항상 같은 색이 되도록 ID를 숫자로 바꿔서 색을 고름
function getAvatarTheme(userId?: string) {
  if (!userId) return avatarThemes[0]

  let hash = 0
  for (const char of userId) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }
  return avatarThemes[hash % avatarThemes.length]
}

// 카페에서 정한 닉네임·레벨 (보여주기만 함). undefined = 불러오는 중, null = 불러오지 못함
function useCafeProfile(userId?: string) {
  const [result, setResult] = useState<{ userId: string; cafe: CafeProfile | null }>()
  useEffect(() => {
    if (!userId) return
    let ignore = false
    fetchMyCafeProfile(userId).then((cafe) => {
      if (!ignore) setResult({ userId, cafe })
    })
    return () => {
      ignore = true
    }
  }, [userId])
  return result && result.userId === userId ? result.cafe : undefined
}

export default function Profile({ profile, onNavigate }: ScreenProps) {
  const session = useSession()
  const isAdmin = useIsAdmin()
  const cafe = useCafeProfile(session?.user.id)
  const avatarTheme = getAvatarTheme(session?.user.id)
  // 처음 설정하거나 예전 형식(구간)으로 저장된 경우에는 '선택 안 함'에서 시작
  const [status, setStatus] = useState<RelationshipStatus | null>(profile?.status ?? null)
  // 솔로는 상대방이 없으니 상대방 성별을 회색으로 막고 '선택 안 함'으로 저장
  const isSolo = status === "솔로"
  const savedPeriod = parseRelationship(profile?.relationship)
  const [periodNone, setPeriodNone] = useState(!savedPeriod)
  const [years, setYears] = useState(savedPeriod?.years ?? "")
  const [months, setMonths] = useState(savedPeriod?.months ?? "")
  const [myGender, setMyGender] = useState(profile?.myGender ?? NONE)
  const [partnerGender, setPartnerGender] = useState(
    profile?.partnerGender ?? NONE,
  )
  const [saved, setSaved] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const confirm = useConfirm()
  const showToast = useToast()
  const [withdrawing, setWithdrawing] = useState(false)

  // 회원 탈퇴: 글·댓글·장소 후기는 "떠난 해방이"의 글로 남고, 계정·프로필·공감·저장 목록은 지워짐
  async function handleWithdraw() {
    const ok = await confirm({
      title: "정말 탈퇴할까요?",
      message: (
        <>
          탈퇴해도 <b className="confirm-highlight">작성한 글은 다른 해방이들을 위해 익명으로 남아요.</b>{" "}
          혹시 지우고 싶다면, 프로필 페이지 → 내가 쓴 글에서 지워주세요.
        </>
      ),
      checkLabel: "확인했습니다",
      confirmLabel: "탈퇴하기",
    })
    if (!ok) return
    setWithdrawing(true)
    try {
      await deleteAccount()
      onNavigate("home")
    } catch (error) {
      showToast(error instanceof ApiError && error.status === 403 ? error.message : "탈퇴하지 못했어요. 잠시 후 다시 시도해주세요.")
    } finally {
      setWithdrawing(false)
    }
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    if (!(await isSignedIn())) {
      setShowLogin(true)
      return
    }

    try {
      const relationship = periodNone ? null : formatRelationship(years, months)
      if (!periodNone && !relationship) setPeriodNone(true)
      await saveMyProfile({
        status,
        relationship,
        myGender,
        partnerGender: isSolo ? NONE : partnerGender,
      })
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2200)
    } catch {
      window.alert("저장하지 못했어요. 잠시 후 다시 시도해주세요.")
    }
  }

  return (
    <div className="candidate-page page-b-white member-page">
      <Header active="profile" onNavigate={onNavigate} />
      <main className="member-main profile-main">
        <section className="member-intro">
          <span className="member-intro-icon profile-icon">
            <Icon name="user" size={22} />
          </span>
          <div>
            <span className="section-kicker">PROFILE SETTINGS</span>
            <h1>프로필 설정</h1>
            <p>기본 정보를 설정하고 해방이들과 더욱 공감해 보세요.</p>
          </div>
        </section>

        <div className="profile-layout">
          <div className="profile-side-column">
            <aside className="profile-summary">
              <div
                className={`default-profile-avatar avatar-theme-${avatarTheme}`}
              >
                <span>
                  <Icon name="heart" size={31} />
                </span>
                <i />
                <b />
              </div>
              <strong className="profile-anon-name">
                {isAdmin ? "관리자 해방이" : "익명의 해방이"}
              </strong>
              <h2>{session?.user.email ?? "로그인이 필요해요"}</h2>
              <p>
                게시글과 댓글은 모두 익명으로 표시돼요.
              </p>
              <div className="privacy-note">
                <Icon name="sparkle" size={17} />
                <span>
                  이메일 정보는 로그인을 위해서만 사용되며 다른 사용자에게
                  공개되지 않아요.
                </span>
              </div>
            </aside>
            {session && (
              // 카페는 이 사이트(React 라우터) 밖의 앱이라 링크로 페이지를 새로 불러옴
              <a className="saved-library-card cafe-nickname-card" href="/cafe/">
                <span className="saved-library-icon">
                  <img src="/home/cafe-icon.svg" alt="" />
                </span>
                <span>
                  <small>연애해방 cafe</small>
                  <b>
                    {cafe === undefined
                      ? "불러오는 중…"
                      : (cafe?.nickname ?? "아직 정하지 않았어요")}
                    {cafe?.nickname && <em className="cafe-level">Lv.{cafe.level}</em>}
                  </b>
                </span>
                <Icon name="arrow" size={18} />
              </a>
            )}
            <button
              className="saved-library-card"
              type="button"
              onClick={() => onNavigate("saved")}
            >
              <span className="saved-library-icon">
                <Icon name="bookmark" size={20} />
              </span>
              <span>
                <b>저장 목록</b>
              </span>
              <Icon name="arrow" size={18} />
            </button>
            <button
              className="saved-library-card"
              type="button"
              onClick={() => onNavigate("myPosts")}
            >
              <span className="saved-library-icon">
                <Icon name="pen" size={20} />
              </span>
              <span>
                <b>내가 쓴 글 보기</b>
              </span>
              <Icon name="arrow" size={18} />
            </button>
            {isAdmin && (
              <button
                className="saved-library-card"
                type="button"
                onClick={() => onNavigate("admin")}
              >
                <span className="saved-library-icon">
                  <Icon name="sparkle" size={20} />
                </span>
                <span>
                  <b>관리자 페이지</b>
                </span>
                <Icon name="arrow" size={18} />
              </button>
            )}
            {session && (
              <div className="profile-account-actions">
              {/* 로그아웃하면 전체 화면에 "로그아웃 되었습니다" 안내가 뜨고 홈으로 이동 */}
              <button
                className="profile-logout"
                type="button"
                onClick={async () => {
                  const ok = await confirm({
                    title: "로그아웃할까요?",
                    confirmLabel: "로그아웃",
                  })
                  if (!ok) return
                  await supabase.auth.signOut()
                  onNavigate("home")
                }}
              >
                로그아웃
              </button>
              {/* 관리자 계정은 탈퇴할 수 없어서 버튼을 숨김 (서버에서도 막음) */}
              {!isAdmin && (
                <button
                  className="profile-logout"
                  type="button"
                  disabled={withdrawing}
                  onClick={() => void handleWithdraw()}
                >
                  {withdrawing ? "탈퇴하는 중…" : "탈퇴하기"}
                </button>
              )}
              </div>
            )}
          </div>

          <form className="profile-form" onSubmit={handleSave}>
            <div className="profile-form-heading">
              <div>
                <span className="section-kicker">RELATIONSHIP SETTINGS</span>
                <h2>관계 정보 설정</h2>
              </div>
              <span>모든 항목은 선택 사항이에요</span>
            </div>

            <fieldset>
              <legend>
                <span>00</span> 관계 상태
              </legend>
              <div className="option-grid status-options">
                {[...statusOptions, null].map((item) => (
                  <label className={status === item ? "selected" : ""} key={item ?? NONE}>
                    <input
                      type="radio"
                      name="relationship-status"
                      checked={status === item}
                      onChange={() => setStatus(item)}
                    />
                    <span>{item ?? NONE}</span>
                    <i />
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend>
                <span>01</span> 관계 기간
                <small className="legend-note">
                  {status === "솔로" ? "마지막 연애가 끝난 지" : status === "부부" ? "부부가 된 기간" : "지금 관계를 이어온 기간"}
                </small>
              </legend>
              <div className="option-grid relationship-choice">
                <label className={periodNone ? "selected" : ""}>
                  <input
                    type="radio"
                    name="relationship"
                    checked={periodNone}
                    onChange={() => setPeriodNone(true)}
                  />
                  <span>{NONE}</span>
                  <i />
                </label>
                <label
                  className={`period-option ${periodNone ? "" : "selected"}`}
                >
                  <input
                    type="radio"
                    name="relationship"
                    aria-label="관계 기간 직접 입력"
                    checked={!periodNone}
                    onChange={() => setPeriodNone(false)}
                  />
                  <span className="period-inputs">
                    <input
                      className="period-number"
                      inputMode="numeric"
                      placeholder="0"
                      aria-label="관계 기간 년"
                      value={years}
                      onFocus={() => setPeriodNone(false)}
                      onChange={(event) =>
                        setYears(toNumberText(event.target.value, MAX_YEARS))
                      }
                    />
                    년
                    <input
                      className="period-number"
                      inputMode="numeric"
                      placeholder="0"
                      aria-label="관계 기간 개월"
                      value={months}
                      onFocus={() => setPeriodNone(false)}
                      onChange={(event) =>
                        setMonths(toNumberText(event.target.value, MAX_MONTHS))
                      }
                    />
                    개월
                  </span>
                  <i />
                </label>
              </div>
              <p className="field-hint">*1개월 미만은 0개월을 입력해주세요</p>
            </fieldset>

            <div className="gender-fields">
              <fieldset>
                <legend>
                  <span>02</span> 나의 성별
                </legend>
                <div className="option-grid gender-options">
                  {genderOptions.map((item) => (
                    <label
                      className={myGender === item ? "selected" : ""}
                      key={item}
                    >
                      <input
                        type="radio"
                        name="my-gender"
                        value={item}
                        checked={myGender === item}
                        onChange={() => setMyGender(item)}
                      />
                      <span>{item}</span>
                      <i />
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset disabled={isSolo} className={isSolo ? "is-disabled" : ""}>
                <legend>
                  <span>03</span> 상대방 성별
                </legend>
                <div className="option-grid gender-options">
                  {genderOptions.map((item) => (
                    <label
                      className={(isSolo ? NONE : partnerGender) === item ? "selected" : ""}
                      key={item}
                    >
                      <input
                        type="radio"
                        name="partner-gender"
                        value={item}
                        checked={(isSolo ? NONE : partnerGender) === item}
                        onChange={() => setPartnerGender(item)}
                      />
                      <span>{item}</span>
                      <i />
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="profile-actions">
              <button
                className="cancel-button"
                type="button"
                onClick={() => onNavigate("home")}
              >
                홈으로
              </button>
              <button className="primary-button" type="submit">
                변경사항 저장 <Icon name="arrow" size={18} />
              </button>
            </div>
          </form>
        </div>
      </main>
      {saved && (
        <div className="save-toast">
          <Icon name="sparkle" size={18} /> 프로필이 저장되었어요
        </div>
      )}
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}

      <MobileNav active="profile" onNavigate={onNavigate} />
    </div>
  )
}