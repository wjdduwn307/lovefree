import { defineConfig } from 'vite';
// top-level await (font loading) needs an es2022 target
// base: 연애해방 사이트의 /cafe/ 주소 밑에 붙여서 서비스하므로 모든 파일 경로를 /cafe/ 기준으로 만듦
export default defineConfig({ base: '/cafe/', build: { target: 'es2022' }, esbuild: { target: 'es2022' }, optimizeDeps: { esbuildOptions: { target: 'es2022' } } });
