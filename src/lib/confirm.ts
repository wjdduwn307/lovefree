import { createContext, useContext, type ReactNode } from "react"

export type ConfirmOptions = {
  title: string
  message?: ReactNode
  confirmLabel?: string
  // 넣으면 이 글자의 체크박스를 체크해야 확인 버튼을 누를 수 있음 (탈퇴처럼 되돌릴 수 없는 일)
  checkLabel?: string
}

// 사이트 확인 창을 띄우고, 확인을 누르면 true / 취소하면 false
//   const confirm = useConfirm()
//   if (!(await confirm({ title: "삭제할까요?" }))) return
export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<Confirm>(async () => false)

export function useConfirm() {
  return useContext(ConfirmContext)
}
