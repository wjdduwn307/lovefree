# 연애해방 3D 상담카페

Three.js + Vite. 단일 HTML 프로토타입을 모듈로 나눈 버전입니다.

```bash
npm install
npm run dev        # http://localhost:5173  (?debug 붙이면 window.__cafe)
npm run build      # dist/
```

- 구조와 Supabase 실시간 설계: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- DB 스키마·RPC·Realtime 권한: [`supabase/schema.sql`](supabase/schema.sql)
- Supabase 연결 레이어(아직 미연결): `src/net/cafeNet.js`

지금은 다른 사용자를 NPC가 흉내 냅니다. 실제 연결은 `docs/ARCHITECTURE.md` 6번 순서대로 진행하면 됩니다.
