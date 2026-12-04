import { useState } from "react"
import { useRevalidator } from "react-router"
import {
  hideTerm,
  restoreTerm,
  saveTerm,
  type AdminTerm,
} from "../data/hotTopics"
import {
  deleteInquiry,
  setInquiryRead,
  type Inquiry,
} from "../data/inquiries"
import { useConfirm } from "../lib/confirm"
import type { Page } from "../types"
import { Header, MobileNav } from "./Home"

function failureMessage(error: unknown) {
  return (error as { code?: string }).code === "23505"
    ? "이미 다른 검색어가 고정된 순위예요."
    : "처리하지 못했어요. 잠시 후 다시 시도해주세요."
}

function TermRow({ item }: { item: AdminTerm }) {
  const revalidator = useRevalidator()
  const confirm = useConfirm()
  const [label, setLabel] = useState(item.label ?? "")
  const [pin, setPin] = useState(item.pinnedRank ? String(item.pinnedRank) : "")
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      await revalidator.revalidate()
    } catch (error) {
      window.alert(failureMessage(error))
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    void (async () => {
      const ok = await confirm({
        title: `‘${item.term}’을(를) 순위에서 삭제할까요?`,
        confirmLabel: "삭제",
      })
      if (ok) await run(() => hideTerm(item.term))
    })()
  }

  if (item.hidden) {
    return (
      <div className="admin-term-row is-hidden" data-term={item.term}>
        <b>삭제됨</b>
        <div>
          <strong>{item.term}</strong>
          <small>최근 7일 {item.searchCount}회 검색</small>
        </div>
        <button
          className="admin-action"
          disabled={busy}
          onClick={() => void run(() => restoreTerm(item.term))}
        >
          복구
        </button>
      </div>
    )
  }

  return (
    <div className="admin-term-row" data-term={item.term}>
      <b>
        {item.currentRank
          ? String(item.currentRank).padStart(2, "0")
          : "-"}
      </b>
      <div>
        <strong>{item.term}</strong>
        <small>최근 7일 {item.searchCount}회 검색</small>
      </div>
      <input
        aria-label={`${item.term} 표시 이름`}
        maxLength={20}
        placeholder="표시 이름"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
      />
      <select
        aria-label={`${item.term} 고정 순위`}
        value={pin}
        onChange={(event) => setPin(event.target.value)}
      >
        <option value="">자동</option>
        {[1, 2, 3, 4, 5].map((rank) => (
          <option key={rank} value={rank}>
            {rank}위 고정
          </option>
        ))}
      </select>
      <button
        className="admin-action"
        disabled={busy}
        onClick={() =>
          void run(() => saveTerm(item.term, label, pin ? Number(pin) : null))
        }
      >
        저장
      </button>
      <button className="admin-action danger" disabled={busy} onClick={remove}>
        삭제
      </button>
    </div>
  )
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function InquiryCard({ item }: { item: Inquiry }) {
  const revalidator = useRevalidator()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      await revalidator.revalidate()
    } catch {
      window.alert("처리하지 못했어요. 잠시 후 다시 시도해주세요.")
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    void (async () => {
      const ok = await confirm({
        title: "이 문의를 삭제할까요?",
        message: "삭제하면 되돌릴 수 없어요.",
        confirmLabel: "삭제",
      })
      if (ok) await run(() => deleteInquiry(item.id))
    })()
  }

  // 이메일을 남기지 않은 문의는 답장할 수 없음
  const replyHref = item.replyEmail
    ? `mailto:${item.replyEmail}?subject=${encodeURIComponent(
        `[연애해방] ${item.category} 답변드립니다`,
      )}`
    : null

  return (
    <article className={`admin-inquiry ${item.isRead ? "" : "is-unread"}`}>
      <div className="admin-inquiry-head">
        <span className={`tag ${item.category === "신고" ? "is-report" : ""}`}>
          {item.category}
        </span>
        {!item.isRead && <span className="new">NEW</span>}
        {replyHref ? <a href={replyHref}>{item.replyEmail}</a> : <span>답장 이메일 없음</span>}
        <span>{item.fromMember ? "회원" : "비회원"}</span>
        <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
      </div>
      <p className="admin-inquiry-body">{item.body}</p>
      <div className="admin-inquiry-actions">
        {replyHref && (
          <a className="admin-action" href={replyHref}>
            답장하기
          </a>
        )}
        <button
          className="admin-action"
          disabled={busy}
          onClick={() => void run(() => setInquiryRead(item.id, !item.isRead))}
        >
          {item.isRead ? "안 읽음으로" : "읽음 처리"}
        </button>
        <button className="admin-action danger" disabled={busy} onClick={remove}>
          삭제
        </button>
      </div>
    </article>
  )
}

export default function Admin({
  terms,
  inquiries,
  onNavigate,
}: {
  terms: AdminTerm[]
  inquiries: Inquiry[]
  onNavigate: (page: Page) => void
}) {
  const [tab, setTab] = useState<"terms" | "inquiries">("terms")
  const unread = inquiries.filter((item) => !item.isRead).length

  return (
    <div className="candidate-page page-b-white feed-page">
      <Header active="admin" onNavigate={onNavigate} />
      <main className="feed-main">
        <section className="feed-intro">
          <div>
            <span className="section-kicker">ADMIN</span>
            <h1>관리자 페이지</h1>
            <p>
              {tab === "terms"
                ? "삭제한 검색어는 복구하기 전까지 순위에 다시 나오지 않아요."
                : "홈 하단 ‘관리자에게 문의하기’로 들어온 문의예요. 이메일을 남긴 문의는 답장하기로 바로 메일을 쓸 수 있어요."}
            </p>
          </div>
        </section>

        <div className="admin-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === "terms"}
            className={tab === "terms" ? "is-active" : ""}
            onClick={() => setTab("terms")}
          >
            Hot 주제
          </button>
          <button
            role="tab"
            aria-selected={tab === "inquiries"}
            className={tab === "inquiries" ? "is-active" : ""}
            onClick={() => setTab("inquiries")}
          >
            문의함
            {unread > 0 && <span className="admin-badge">{unread}</span>}
          </button>
        </div>

        {tab === "terms" ? (
          <section className="admin-term-list">
            {terms.map((item) => (
              <TermRow
                key={`${item.term}:${item.label}:${item.pinnedRank}:${item.hidden}`}
                item={item}
              />
            ))}
          </section>
        ) : (
          <section className="admin-inquiry-list">
            {inquiries.length === 0 ? (
              <p className="admin-inquiry-empty">아직 들어온 문의가 없어요.</p>
            ) : (
              inquiries.map((item) => <InquiryCard key={item.id} item={item} />)
            )}
          </section>
        )}
      </main>
      <MobileNav active="admin" onNavigate={onNavigate} />
    </div>
  )
}
