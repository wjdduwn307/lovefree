# 연애해방 클라이언트 (lovefree-client)

연애 고민을 익명으로 나누고, 해결 후기와 "해방 장소"를 공유하는 웹 서비스의 React 클라이언트입니다.

- 배포: https://lovefree.vercel.app (Vercel)
- API 서버 저장소: [lovefree-server](https://github.com/wjdduwn307/lovefree-server)

## 구성

| 구성 요소 | 하는 일 |
| --- | --- |
| React 화면 (이 저장소) | 입력·결과 표시, 로그인 상태에 맞는 메뉴 |
| 브라우저의 Supabase SDK | 회원가입·로그인(이메일·Google), 토큰 보관·갱신, 후기 사진 업로드 |
| API 서버 (lovefree-server) | 토큰 검증, 관리자 권한 확인, 글·댓글·공감·장소·문의 처리 |
| Supabase (PostgreSQL·Auth·Storage) | 데이터 저장, 인증, 사진 저장 |

**요청 흐름:** 로그인 → Supabase Auth가 토큰 발급 → `src/lib/api.ts`가 `Authorization: Bearer <토큰>`을 붙여 API 서버 호출 → 서버가 검증 후 처리

## 실행

```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev                  # http://localhost:5173
```

API 서버를 같이 켜야 데이터가 보입니다 (lovefree-server에서 `npm run dev`, 기본 http://localhost:3000).

| 환경변수 | 설명 |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | 로그인용 Supabase 공개 값 |
| `VITE_API_URL` | API 서버 주소 |
| `VITE_KAKAO_MAP_KEY` | 해방 장소 지도 |
| `VITE_GOOGLE_CLIENT_ID` | 구글 로그인 버튼 |

## 폴더

- `src/pages/` 화면
- `src/data/` API 서버 호출 (글·댓글, 장소, 검색어, 문의)
- `src/lib/api.ts` axios 인스턴스 (토큰 자동 첨부, 에러 정리)
- `cafe/` 3D 카페 (별도 Vercel 프로젝트, `/cafe/`로 연결)
