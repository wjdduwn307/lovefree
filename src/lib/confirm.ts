import { createContext, useContext } from "react"

export type ConfirmOptions = {
  title: string
  message?: string
  confirmLabel?: string
}

// 사이트 확인 창을 띄우고, 확인을 누르면 true / 취소하면 false
//   const confirm = useConfirm()
//   if (!(await confirm({ title: "삭제할까요?" }))) return
export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<Confirm>(async () => false)

export function useConfirm() {
  return useContext(ConfirmContext)
}
