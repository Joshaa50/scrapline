import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5199, strictPort: true }, build: { chunkSizeWarningLimit: 1500, modulePreload: false, assetsInlineLimit: 200000 } });
