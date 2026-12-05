import axios, { type AxiosError } from "axios"
import { supabase } from "./supabase"

// 연애해방 API 서버 (lovefree-server). 로그인은 그대로 Supabase Auth가 하고,
// 데이터 요청은 이 서버로 보내요. 서버가 토큰을 검증하고 권한을 확인한 뒤 DB를 불러요.
const baseURL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "")

// Render 무료 서버는 한동안 요청이 없으면 잠들고, 깨어나는 데 최대 1분 가까이 걸려서 넉넉히 기다림
export const api = axios.create({ baseURL, timeout: 60000 })

// 로그인했으면 Supabase가 발급한 액세스 토큰을 Authorization 헤더에 실음 (만료 전 자동 갱신은 Supabase SDK가 함)
api.interceptors.request.use(async (config) => {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export class ApiError extends Error {
  status: number
  // DB 에러 코드 (예: "23505" = 이미 있는 값)
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
  }
}

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; code?: string }>) => {
    const status = error.response?.status ?? 0
    const body = error.response?.data
    return Promise.reject(new ApiError(body?.message ?? "서버에 연결하지 못했어요", status, body?.code))
  },
)

export async function signedIn() {
  const { data } = await supabase.auth.getSession()
  return Boolean(data.session)
}
