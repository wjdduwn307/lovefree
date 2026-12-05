import { useEffect, useRef, useState, type ReactNode } from "react"

// 사이트 디자인에 맞춘 확인 창 (브라우저 기본 confirm 대신 사용)
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "확인",
  cancelLabel = "취소",
  checkLabel,
  onConfirm,
  onCancel,
}: {
  title: string
  message?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  checkLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const confirmRef = useRef<HTMLButtonElement>(null)
  const checkRef = useRef<HTMLInputElement>(null)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    // 체크박스가 있으면 확인 버튼이 잠겨 있으니 체크박스에 먼저 포커스
    ;(checkRef.current ?? confirmRef.current)?.focus()
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return
      // 아래에 열린 창(장소 후기 등)까지 같이 닫히지 않게 여기서 멈춤
      e.stopPropagation()
      onCancel()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [onCancel])

  return (
    <div className="confirm-backdrop" onClick={onCancel}>
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title">{title}</h2>
        {message && <p>{message}</p>}
        {checkLabel && (
          <label className="confirm-check">
            <input
              ref={checkRef}
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <span>{checkLabel}</span>
          </label>
        )}
        <div className="confirm-actions">
          <button type="button" className="confirm-cancel" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className="confirm-ok"
            disabled={Boolean(checkLabel) && !checked}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
