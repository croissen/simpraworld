import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  // 이 앱이 simpraworld.com 루트를 차지(마케팅 페이지 + /my-universe 캔버스 라우트 단일 배포).
  base: '/',
  plugins: [react()],
  server: { host: true, port: 1123, strictPort: true },
  // styled-components v6 + Vite: React 사본 중복으로 "Invalid hook call" 나는 것 방지
  resolve: {
    dedupe: ['react', 'react-dom', 'styled-components'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'styled-components'],
  },
  // 미션데일리(/mission-daily/)는 사이트 스타일과 섞이지 않게 별도 HTML 엔트리로 빌드
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        missionDaily: resolve(__dirname, 'mission-daily/index.html'),
      },
    },
  },
})
