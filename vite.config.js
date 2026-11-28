import { defineConfig } from 'vite';
// top-level await (font loading) needs an es2022 target
export default defineConfig({ build: { target: 'es2022' }, esbuild: { target: 'es2022' }, optimizeDeps: { esbuildOptions: { target: 'es2022' } } });
