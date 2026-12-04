import { api } from "../lib/api"

export const INQUIRY_CATEGORIES = ["일반 문의", "신고", "버그 제보", "제안"] as const
export type InquiryCategory = (typeof INQUIRY_CATEGORIES)[number]

export type Inquiry = {
  id: number
  category: InquiryCategory
  replyEmail: string | null
  body: string
  isRead: boolean
  createdAt: string
  fromMember: boolean
}

// 보내는 사람은 문의를 다시 읽을 권한이 없으므로 결과를 돌려받지 않음
export async function sendInquiry(input: {
  category: InquiryCategory
  replyEmail: string
  body: string
}) {
  await api.post("/api/inquiries", {
    category: input.category,
    // 비워 두면 답장 없이 문의만 전달
    replyEmail: input.replyEmail.trim() || null,
    body: input.body.trim(),
  })
}

export async function fetchInquiries(): Promise<Inquiry[]> {
  const { data } = await api.get<{ inquiries: Inquiry[] }>("/api/inquiries")
  return data.inquiries
}

export async function setInquiryRead(id: number, isRead: boolean) {
  await api.patch(`/api/inquiries/${id}`, { isRead })
}

export async function deleteInquiry(id: number) {
  await api.delete(`/api/inquiries/${id}`)
}
