import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths: works on any static host or sub-path (e.g. GitHub Pages)
  server: { port: 5173 },
  build: { chunkSizeWarningLimit: 1500 },
});
