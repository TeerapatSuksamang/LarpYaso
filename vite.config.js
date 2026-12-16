import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  base: './', // relative paths: works on any static host or sub-path (e.g. GitHub Pages)
  // Skip requests for optional art absent from the published build.
  // In dev, continue detecting drop-in models on reload.
  define: {
    __BUILT_MODELS__: command === 'build'
      ? JSON.stringify(readdirSync('public/assets/models', { recursive: true })
          .filter((name) => name.endsWith('.glb'))
          .map((name) => name.replaceAll('\\', '/')))
      : 'null',
  },
  server: { port: 5173 },
  build: { chunkSizeWarningLimit: 1500 },
}));
