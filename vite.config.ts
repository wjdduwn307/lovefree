import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 개발 서버에서도 /cafe/를 배포된 카페로 연결 (배포 사이트는 vercel.json이 같은 일을 함)
    proxy: {
      '/cafe': {
        target: 'https://lovefree-cafe.vercel.app',
        changeOrigin: true,
      },
    },
  },
})
