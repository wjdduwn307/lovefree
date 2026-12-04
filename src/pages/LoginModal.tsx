import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { GOOGLE_CLIENT_ID, renderGoogleButton } from '../lib/googleSignIn'
import { supabase } from '../lib/supabase'
import TermsSheet, { type TermsKind } from './Terms'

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

// 구글이 직접 그려 주는 로그인 버튼. 구글 화면에 supabase.co 대신 우리 사이트 주소가 보여요
function GoogleSignInButton({
  onSuccess,
  onError,
  fallback,
}: {
  onSuccess: () => void
  onError: () => void
  fallback: ReactNode
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(!GOOGLE_CLIENT_ID)
  // 콜백이 바뀌어도 버튼을 다시 그리지 않도록 최신 값만 기억
  const handlers = useRef({ onSuccess, onError })
  useEffect(() => {
    handlers.current = { onSuccess, onError }
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container || !GOOGLE_CLIENT_ID) return
    renderGoogleButton(container, {
      width: container.clientWidth || 272,
      onSuccess: () => handlers.current.onSuccess(),
      onError: () => handlers.current.onError(),
    }).catch(() => setFailed(true))
  }, [])

  if (failed) return <>{fallback}</>
  // 구글 버튼은 높이 44px로 그려져요. 그려지기 전에도 자리를 잡아 둬서 화면이 덜컹이지 않게
  return <div ref={containerRef} className="flex min-h-[44px] w-full justify-center" />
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
  // 이메일 로그인 / 회원가입 화면 전환
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [info, setInfo] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [termsOpen, setTermsOpen] = useState<TermsKind | null>(null)

  const switchMode = (next: 'login' | 'signup' | 'reset') => {
    setMode(next)
    setError('')
    setInfo('')
    setPassword('')
    setPasswordConfirm('')
  }

  // 이메일 + 비밀번호로 로그인하거나 새 계정을 만들어요
  const submitEmail = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    if (mode === 'signup') {
      if (password.length < 6) {
        setError('비밀번호는 6자 이상이어야 해요.')
        return
      }
      if (password !== passwordConfirm) {
        setError('비밀번호가 서로 달라요.')
        return
      }
      if (!agreed) {
        setError('이용약관과 개인정보처리방침에 동의해 주세요.')
        return
      }
    }
    setSubmitting(true)
    if (mode === 'reset') {
      // 메일의 링크를 누르면 지금 페이지로 돌아와 새 비밀번호를 정하는 창이 떠요
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname,
      })
      setSubmitting(false)
      if (error) {
        setError('메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.')
        return
      }
      setInfo('비밀번호 재설정 메일을 보냈어요. 메일의 링크를 눌러 주세요.')
      return
    }
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      setSubmitting(false)
      if (error) {
        setError(
          error.message.includes('Email not confirmed')
            ? '이메일 인증을 먼저 완료해 주세요.'
            : '이메일 또는 비밀번호가 맞지 않아요.',
        )
        return
      }
      onClose()
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      })
      setSubmitting(false)
      if (error) {
        setError(
          error.message.toLowerCase().includes('already')
            ? '이미 가입된 이메일이에요. 로그인해 주세요.'
            : '회원가입을 하지 못했어요. 잠시 후 다시 시도해 주세요.',
        )
        return
      }
      // 이메일 인증이 켜져 있으면 이미 가입된 이메일도 성공처럼 돌아오고, identities만 비어 있어요
      if (data.user && data.user.identities?.length === 0) {
        setError('이미 가입된 이메일이에요. 로그인해 주세요.')
        return
      }
      if (data.session) {
        onClose()
      } else {
        // 이메일 인증이 켜져 있으면 세션 없이 돌아와요
        switchMode('login')
        setInfo('인증 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.')
      }
    }
  }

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
        <h2 className="mb-1 text-lg font-bold">{mode === 'login' ? '로그인' : mode === 'signup' ? '회원가입' : '비밀번호 찾기'}</h2>
        <p className="mb-5 text-sm text-gray-500">
          {mode === 'login'
            ? '이메일로 로그인하거나 소셜 계정으로 바로 시작하세요.'
            : mode === 'signup'
              ? '이메일과 비밀번호로 새 계정을 만들어요.'
              : '가입한 이메일로 비밀번호 재설정 링크를 보내드려요.'}
        </p>
        {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
        {mode === 'signup' && error.startsWith('이미 가입된') && (
          // 이미 가입한 사람은 비밀번호를 잊었을 가능성이 커서 바로 갈 수 있게 해요 (입력한 이메일은 그대로 유지)
          <p className="-mt-1 mb-2 text-xs text-gray-500">
            <button type="button" className="font-semibold text-pink-500 underline underline-offset-2 hover:text-pink-600" onClick={() => switchMode('login')}>
              로그인하기
            </button>
            {' · '}
            <button type="button" className="font-semibold text-pink-500 underline underline-offset-2 hover:text-pink-600" onClick={() => switchMode('reset')}>
              비밀번호를 잊으셨나요?
            </button>
          </p>
        )}
        {info && <p className="mb-2 text-sm text-pink-500">{info}</p>}
        <form className="flex flex-col gap-2" onSubmit={submitEmail}>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="example@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-pink-400"
          />
          {mode !== 'reset' && (
            <input
              type="password"
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'signup' ? '비밀번호 (6자 이상)' : '비밀번호'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-pink-400"
            />
          )}
          {mode === 'signup' && (
            <input
              type="password"
              required
              autoComplete="new-password"
              placeholder="비밀번호 다시 입력"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-pink-400"
            />
          )}
          {mode === 'signup' && (
            // 입력하는 동안 조건을 채웠는지 바로 보여줘요
            <ul className="flex gap-3 px-1 text-[11px]">
              <li className={password.length >= 6 ? 'text-pink-500' : 'text-gray-400'}>
                {password.length >= 6 ? '✓' : '·'} 6자 이상
              </li>
              <li
                className={
                  passwordConfirm && password === passwordConfirm ? 'text-pink-500' : 'text-gray-400'
                }
              >
                {passwordConfirm && password === passwordConfirm ? '✓' : '·'} 비밀번호 일치
              </li>
            </ul>
          )}
          {mode === 'signup' && (
            <label className="mt-1 flex cursor-pointer items-start gap-2 px-1 text-xs text-gray-600">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-pink-500"
              />
              <span>
                <button type="button" className="font-semibold text-pink-500 underline underline-offset-2 hover:text-pink-600" onClick={(e) => { e.preventDefault(); setTermsOpen('terms') }}>
                  이용약관
                </button>
                {' 및 '}
                <button type="button" className="font-semibold text-pink-500 underline underline-offset-2 hover:text-pink-600" onClick={(e) => { e.preventDefault(); setTermsOpen('privacy') }}>
                  개인정보처리방침
                </button>
                에 동의합니다 <span className="text-pink-500">(필수)</span>
              </span>
            </label>
          )}
          <button
            type="submit"
            disabled={submitting || loading !== null}
            className="w-full rounded-xl bg-pink-500 p-2.5 font-semibold text-white transition hover:bg-pink-600 disabled:opacity-60"
          >
            {submitting
              ? '잠시만요…'
              : mode === 'login'
                ? '로그인'
                : mode === 'signup'
                  ? '회원가입'
                  : '재설정 메일 보내기'}
          </button>
          {mode === 'login' && (
            <button
              type="button"
              className="-my-0.5 origin-right scale-[0.8] self-end text-[10px] text-pink-400 underline underline-offset-2 transition hover:text-pink-600"
              onClick={() => switchMode('reset')}
            >
              비밀번호를 잊으셨나요?
            </button>
          )}
        </form>

        {mode !== 'reset' && (
          <>
        <div className="my-4 flex items-center gap-3 text-xs text-gray-400">
          <span className="h-px flex-1 bg-gray-200" />
          또는
          <span className="h-px flex-1 bg-gray-200" />
        </div>

        <div className="flex flex-col gap-2">
          <GoogleSignInButton
            onSuccess={onClose}
            onError={() => setError('구글 로그인에 실패했어요. 잠시 후 다시 시도해 주세요.')}
            fallback={
              // 구글 버튼을 못 불러오면(클라이언트 ID 미설정 등) 예전처럼 Supabase를 거쳐 로그인
              <button
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white p-2.5 font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
                onClick={() => loginWith('google')}
                disabled={loading !== null}
              >
                <GoogleLogo />
                {loading === 'google' ? '구글로 이동 중…' : 'Google로 계속하기'}
              </button>
            }
          />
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
          <p className="mt-3 text-center text-[11px] leading-relaxed text-gray-400">
            소셜 계정으로 계속하면{' '}
            <button type="button" className="underline underline-offset-2 hover:text-pink-500" onClick={() => setTermsOpen('terms')}>
              이용약관
            </button>
            {' 및 '}
            <button type="button" className="underline underline-offset-2 hover:text-pink-500" onClick={() => setTermsOpen('privacy')}>
              개인정보처리방침
            </button>
            에 동의하는 것으로 간주돼요.
          </p>
          </>
        )}

        <p className="mt-5 text-center text-sm text-gray-500">
          {mode === 'login' ? '아직 계정이 없다면? ' : mode === 'signup' ? '이미 계정이 있다면? ' : '비밀번호가 기억났다면? '}
          <button
            type="button"
            className="font-bold text-pink-500 underline underline-offset-2 hover:text-pink-600"
            onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
          >
            {mode === 'login' ? '회원가입' : '로그인'}
          </button>
        </p>
        {termsOpen && <TermsSheet kind={termsOpen} onClose={() => setTermsOpen(null)} />}
      </div>
    </div>
  )
}

// 비밀번호 재설정 메일의 링크로 들어오면 새 비밀번호를 정하는 창
export function ResetPasswordModal({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 6) {
      setError('비밀번호는 6자 이상이어야 해요.')
      return
    }
    if (password !== passwordConfirm) {
      setError('비밀번호가 서로 달라요.')
      return
    }
    setSubmitting(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSubmitting(false)
    if (error) {
      setError(
        error.message.toLowerCase().includes('different')
          ? '이전과 다른 비밀번호를 입력해 주세요.'
          : '비밀번호를 바꾸지 못했어요. 메일 링크를 다시 받아 주세요.',
      )
      return
    }
    setDone(true)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-80 rounded-2xl bg-white p-6">
        <h2 className="mb-1 text-lg font-bold">새 비밀번호 설정</h2>
        {done ? (
          <>
            <p className="mb-5 text-sm text-gray-500">비밀번호가 바뀌었어요. 이제 새 비밀번호로 로그인할 수 있어요.</p>
            <button
              className="w-full rounded-xl bg-pink-500 p-2.5 font-semibold text-white transition hover:bg-pink-600"
              onClick={onClose}
            >
              확인
            </button>
          </>
        ) : (
          <>
            <p className="mb-5 text-sm text-gray-500">앞으로 사용할 비밀번호를 입력해 주세요.</p>
            {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
            <form className="flex flex-col gap-2" onSubmit={submit}>
              <input
                type="password"
                required
                autoComplete="new-password"
                placeholder="새 비밀번호 (6자 이상)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-pink-400"
              />
              <input
                type="password"
                required
                autoComplete="new-password"
                placeholder="새 비밀번호 다시 입력"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-pink-400"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-pink-500 p-2.5 font-semibold text-white transition hover:bg-pink-600 disabled:opacity-60"
              >
                {submitting ? '잠시만요…' : '비밀번호 바꾸기'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
