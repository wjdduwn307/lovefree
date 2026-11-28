import { useState } from 'react'
import { supabase } from '../lib/supabase'

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

function KakaoLogo({ color = '#000' }: { color?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill={color} d="M9 1.5C4.58 1.5 1 4.3 1 7.75c0 2.2 1.47 4.14 3.7 5.25l-.94 3.45c-.08.3.26.55.52.38l4.12-2.72c.2.02.4.03.6.03 4.42 0 8-2.8 8-6.25S13.42 1.5 9 1.5Z" />
    </svg>
  )
}

// 카카오 이메일 동의항목을 쓸 수 있게 되면 true로 바꾸면 버튼이 다시 켜져요
const KAKAO_ENABLED = false

type Provider = 'kakao' | 'google'
const providerNames: Record<Provider, string> = { kakao: '카카오', google: '구글' }

export default function LoginModal({
  notice,
  onClose,
}: {
  notice?: string
  onClose: () => void
}) {
  // 어떤 버튼으로 이동 중인지 (중복 클릭 방지 + 버튼 문구 표시)
  const [loading, setLoading] = useState<Provider | null>(null)
  const [error, setError] = useState('')

  // 구글/카카오 로그인 화면으로 이동했다가, 로그인 후 지금 보던 페이지로 돌아와요
  const loginWith = async (provider: Provider) => {
    setError('')
    setLoading(provider)
    // 이전 로그인 시도의 오류(?error=…)나 토큰(#access_token=…)이 주소에 남아 있으면
    // 돌아왔을 때 로그인이 실패로 처리되므로, 깨끗한 주소만 넘겨요
    const returnUrl = new URL(window.location.href)
    returnUrl.hash = ''
    for (const key of ['error', 'error_code', 'error_description']) {
      returnUrl.searchParams.delete(key)
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: returnUrl.toString() },
    })
    if (error) {
      setError(`${providerNames[provider]} 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.`)
      setLoading(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="relative w-80 rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <button
          className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
          onClick={onClose}
          aria-label="닫기"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {notice && <p className="mb-3 pr-8 text-sm font-bold text-pink-500">{notice}</p>}
        <h2 className="mb-1 text-lg font-bold">로그인</h2>
        <p className="mb-5 text-sm text-gray-500">
          {KAKAO_ENABLED
            ? '카카오 또는 구글 계정으로 바로 시작할 수 있어요.'
            : '구글 계정으로 바로 시작할 수 있어요.'}
        </p>
        {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
        <div className="flex flex-col gap-2">
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white p-2.5 font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
            onClick={() => loginWith('google')}
            disabled={loading !== null}
          >
            <GoogleLogo />
            {loading === 'google' ? '구글로 이동 중…' : 'Google로 계속하기'}
          </button>
          {KAKAO_ENABLED ? (
            // 카카오 디자인 가이드: 배경 #FEE500, 검정 말풍선 심볼, 글자 85% 검정
            <button
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] p-2.5 font-semibold text-black/85 transition hover:brightness-95 disabled:opacity-60"
              onClick={() => loginWith('kakao')}
              disabled={loading !== null}
            >
              <KakaoLogo />
              {loading === 'kakao' ? '카카오로 이동 중…' : '카카오 로그인'}
            </button>
          ) : (
            <button
              className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-gray-100 p-2.5 font-semibold text-gray-400"
              disabled
              title="카카오 로그인은 준비 중이에요"
            >
              <KakaoLogo color="#9ca3af" />
              카카오 로그인 (준비 중)
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
