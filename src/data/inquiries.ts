import { supabase } from "../lib/supabase"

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

type InquiryRow = {
  id: number
  category: InquiryCategory
  reply_email: string | null
  body: string
  is_read: boolean
  created_at: string
  user_id: string | null
}

// 보내는 사람은 문의를 다시 읽을 권한이 없으므로 결과를 돌려받지 않음
export async function sendInquiry(input: {
  category: InquiryCategory
  replyEmail: string
  body: string
}) {
  const { error } = await supabase.from("inquiries").insert({
    category: input.category,
    // 비워 두면 답장 없이 문의만 전달 (010_inquiry_email_optional.sql)
    reply_email: input.replyEmail.trim() || null,
    body: input.body.trim(),
  })
  if (error) throw error
}

export async function fetchInquiries(): Promise<Inquiry[]> {
  const { data, error } = await supabase
    .from("inquiries")
    .select("id, category, reply_email, body, is_read, created_at, user_id")
    .order("created_at", { ascending: false })
    .limit(200)
  if (error) throw error
  return (data as InquiryRow[]).map((row) => ({
    id: row.id,
    category: row.category,
    replyEmail: row.reply_email,
    body: row.body,
    isRead: row.is_read,
    createdAt: row.created_at,
    fromMember: row.user_id !== null,
  }))
}

export async function setInquiryRead(id: number, isRead: boolean) {
  const { error } = await supabase.from("inquiries").update({ is_read: isRead }).eq("id", id)
  if (error) throw error
}

export async function deleteInquiry(id: number) {
  const { error } = await supabase.from("inquiries").delete().eq("id", id)
  if (error) throw error
}
