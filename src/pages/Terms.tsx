// 이용약관 · 개인정보처리방침
// ※ 기본 틀로 작성한 문서예요. 실제 운영 전에 운영자 정보와 내용을 꼭 확인·수정하세요.

export type TermsKind = 'terms' | 'privacy'

type Section = { title: string; body: string[] }

const EFFECTIVE_DATE = '2026년 12월 3일'

const TERMS: Section[] = [
  {
    title: '제1조 (목적)',
    body: [
      '이 약관은 연애해방(이하 "서비스")이 제공하는 연애 고민 공유, 후기, 장소 추천, 카페 등 모든 서비스의 이용 조건과 절차, 이용자와 서비스의 권리·의무 및 책임 사항을 정하는 것을 목적으로 합니다.',
    ],
  },
  {
    title: '제2조 (회원가입)',
    body: [
      '이용자는 이메일 또는 구글 계정으로 회원가입할 수 있으며, 이 약관과 개인정보처리방침에 동의해야 가입이 완료됩니다.',
      '타인의 정보를 도용하거나 허위 정보로 가입한 경우 서비스 이용이 제한될 수 있습니다.',
      '만 14세 미만은 회원가입할 수 없습니다.',
    ],
  },
  {
    title: '제3조 (회원의 의무)',
    body: [
      '회원은 다음 행위를 해서는 안 됩니다.',
      '· 타인을 비방하거나 명예를 훼손하는 글, 욕설·혐오 표현',
      '· 타인의 실명, 연락처, 사진 등 개인정보를 동의 없이 게시하는 행위',
      '· 음란물, 불법 정보, 광고·홍보성 게시물',
      '· 서비스 운영을 방해하거나 계정을 타인에게 양도·대여하는 행위',
      '회원은 자신의 계정과 비밀번호를 안전하게 관리할 책임이 있습니다.',
    ],
  },
  {
    title: '제4조 (게시물)',
    body: [
      '회원이 작성한 게시물의 저작권은 작성자에게 있습니다. 다만 서비스는 서비스 운영·홍보를 위해 게시물을 서비스 안에서 노출할 수 있습니다.',
      '제3조를 위반한 게시물은 사전 통지 없이 숨기거나 삭제할 수 있습니다.',
    ],
  },
  {
    title: '제5조 (서비스 이용 제한 및 탈퇴)',
    body: [
      '회원은 언제든지 탈퇴를 요청할 수 있으며, 서비스는 관련 법령에 따라 지체 없이 처리합니다.',
      '약관을 위반한 회원에 대해서는 경고, 일시 정지, 영구 이용 정지 등의 조치를 할 수 있습니다.',
    ],
  },
  {
    title: '제6조 (책임의 한계)',
    body: [
      '서비스에 게시된 고민 상담, 후기, 장소 정보는 이용자 개인의 의견이며, 서비스는 그 정확성이나 결과에 대해 책임지지 않습니다.',
      '천재지변, 시스템 장애 등 불가항력으로 서비스를 제공할 수 없는 경우 책임이 면제됩니다.',
    ],
  },
  {
    title: '제7조 (약관의 변경)',
    body: [
      '서비스는 필요한 경우 약관을 변경할 수 있으며, 변경 시 적용일 7일 전부터 서비스 안에 공지합니다.',
    ],
  },
]

const PRIVACY: Section[] = [
  {
    title: '1. 수집하는 개인정보',
    body: [
      '· 이메일 가입: 이메일 주소, 비밀번호(암호화 저장)',
      '· 구글 로그인: 이메일 주소, 이름, 프로필 사진',
      '· 서비스 이용 중 자동 수집: 접속 기록, 작성한 게시물·후기·좋아요·저장 기록',
      '· 관리자 문의: 답장 받을 이메일 주소, 문의 내용',
    ],
  },
  {
    title: '2. 이용 목적',
    body: [
      '· 회원 식별 및 로그인, 비밀번호 재설정',
      '· 게시물 작성, 후기, 저장 등 서비스 기능 제공',
      '· 부정 이용 방지 및 문의 답변',
    ],
  },
  {
    title: '3. 보관 기간',
    body: [
      '회원 탈퇴 시 개인정보는 지체 없이 파기합니다. 다만 관련 법령에서 보관을 요구하는 정보는 해당 기간 동안 보관합니다.',
    ],
  },
  {
    title: '4. 제3자 제공 및 처리 위탁',
    body: [
      '서비스는 이용자의 개인정보를 외부에 판매하거나 제공하지 않습니다.',
      '서비스 운영을 위해 아래 업체에 처리를 위탁합니다.',
      '· Supabase: 회원 인증 및 데이터 저장',
      '· Vercel: 웹사이트 호스팅',
      '· Google: 구글 계정 로그인',
    ],
  },
  {
    title: '5. 이용자의 권리',
    body: [
      '이용자는 언제든지 자신의 개인정보를 조회·수정하거나 삭제(회원 탈퇴)를 요청할 수 있습니다.',
    ],
  },
  {
    title: '6. 문의',
    body: ['개인정보 관련 문의는 홈 화면 하단의 ‘관리자에게 문의하기’로 남겨 주세요.'],
  },
]

const DOCS: Record<TermsKind, { title: string; sections: Section[] }> = {
  terms: { title: '이용약관', sections: TERMS },
  privacy: { title: '개인정보처리방침', sections: PRIVACY },
}

export default function TermsSheet({ kind, onClose }: { kind: TermsKind; onClose: () => void }) {
  const doc = DOCS[kind]
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => {
        e.stopPropagation()
        onClose()
      }}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h3 className="text-base font-bold">{doc.title}</h3>
          <button
            className="grid h-8 w-8 place-items-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
            onClick={onClose}
            aria-label="닫기"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 text-[13px] leading-relaxed text-gray-600">
          {doc.sections.map((section) => (
            <section key={section.title} className="mb-4">
              <h4 className="mb-1 font-semibold text-gray-800">{section.title}</h4>
              {section.body.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </section>
          ))}
          <p className="mt-2 text-xs text-gray-400">시행일: {EFFECTIVE_DATE}</p>
        </div>
        <div className="border-t border-gray-100 p-4">
          <button
            className="w-full rounded-xl bg-pink-500 p-2.5 font-semibold text-white transition hover:bg-pink-600"
            onClick={onClose}
          >
            확인
          </button>
        </div>
      </div>
    </div>
  )
}
