import { defineConfig } from 'vite';
export default defineConfig({ server: { allowedHosts: process.env.FREECODE_PREVIEW_HOST ? [process.env.FREECODE_PREVIEW_HOST] : [], proxy: { '/api': { target: 'http://127.0.0.1:8000', rewrite: path => path.replace(/^\/api/, '') } } },
  build: { rollupOptions: { input: { main: 'index.html', showcase: 'showcase.html' } } } });
