import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 개발 서버에서도 /cafe/를 배포된 카페로 연결 (배포 사이트는 vercel.json이 같은 일을 함)
    // 아직 안 올린 카페 코드를 시험할 땐: CAFE_DEV_URL=http://localhost:5173 npm run dev
    proxy: {
      '/cafe': {
        target: process.env.CAFE_DEV_URL ?? 'https://lovefree-cafe.vercel.app',
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
