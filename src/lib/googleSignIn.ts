// 구글 로그인 창을 우리 사이트에서 직접 띄우는 방식 (Google Identity Services)
// supabase.co를 거치지 않아서 구글 화면에 우리 사이트 주소가 보여요.
import { supabase } from './supabase'

export const GOOGLE_CLIENT_ID: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID

type CredentialResponse = { credential: string }

type GoogleIdApi = {
  initialize: (options: {
    client_id: string
    callback: (response: CredentialResponse) => void
    nonce?: string
    use_fedcm_for_button?: boolean
  }) => void
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } }
  }
}

let scriptPromise: Promise<GoogleIdApi> | null = null

function loadGoogleScript() {
  scriptPromise ??= new Promise<GoogleIdApi>((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve(window.google.accounts.id)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () =>
      window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('google script'))
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('google script'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

// 구글 공식 버튼을 container 안에 그려요. 로그인에 성공하면 onSuccess, 실패하면 onError
export async function renderGoogleButton(
  container: HTMLElement,
  { width, onSuccess, onError }: { width: number; onSuccess: () => void; onError: () => void },
) {
  if (!GOOGLE_CLIENT_ID) throw new Error('VITE_GOOGLE_CLIENT_ID is not set')
  const api = await loadGoogleScript()

  // 같은 로그인 응답이 재사용되지 않게 매번 새 nonce를 만들어, 구글엔 해시를 Supabase엔 원본을 보내요
  const rawNonce = crypto.randomUUID()
  const hashedNonce = await sha256Hex(rawNonce)

  api.initialize({
    client_id: GOOGLE_CLIENT_ID,
    nonce: hashedNonce,
    use_fedcm_for_button: true,
    callback: async ({ credential }) => {
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: credential,
        nonce: rawNonce,
      })
      if (error) onError()
      else onSuccess()
    },
  })
  container.replaceChildren()
  api.renderButton(container, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    shape: 'rectangular',
    text: 'continue_with',
    logo_alignment: 'center',
    locale: 'ko',
    width,
  })
}
