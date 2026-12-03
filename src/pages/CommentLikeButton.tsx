import { useState } from "react"
import { useRevalidator } from "react-router"
import {
  isSignedIn,
  likeComment,
  unlikeComment,
  type PostComment,
} from "../data/feedPosts"
import { usePromptLogin } from "../lib/loginPrompt"
import { Icon } from "./Home"

// 댓글의 "도움됐어요" (게시글 공감 버튼과 같은 방식)
export default function CommentLikeButton({ comment }: { comment: PostComment }) {
  const revalidator = useRevalidator()
  const promptLogin = usePromptLogin()
  // 누르자마자 하트와 숫자가 바뀌도록 서버 응답 전까지 임시 상태를 보여줌
  const [pending, setPending] = useState<boolean | null>(null)
  const [popping, setPopping] = useState(false)
  const liked = pending ?? comment.isLiked
  const count =
    pending === null ? comment.likes : comment.likes + (pending ? 1 : -1)

  async function toggle() {
    if (pending !== null) return
    if (!(await isSignedIn())) {
      promptLogin("로그인 후 공감할 수 있어요")
      return
    }

    const next = !liked
    setPending(next)
    setPopping(next)
    try {
      if (next) await likeComment(comment.id)
      else await unlikeComment(comment.id)
      await revalidator.revalidate()
    } catch {
      window.alert("처리하지 못했어요. 잠시 후 다시 시도해주세요.")
    } finally {
      setPending(null)
    }
  }

  return (
    <button
      className={["comment-like", liked && "is-liked", popping && "like-pop"]
        .filter(Boolean)
        .join(" ")}
      aria-pressed={liked}
      title={liked ? "공감 취소" : "도움됐어요"}
      onClick={toggle}
      onAnimationEnd={() => setPopping(false)}
    >
      <Icon name="heart" size={14} filled={liked} /> 도움됐어요
      {count > 0 && ` ${count}`}
    </button>
  )
}
