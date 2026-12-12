import { defineConfig } from 'vite';

// Static build with a relative base so dist/ can be opened from any sub-path.
export default defineConfig({
  base: './',
  // parallel dev servers can keep separate dependency caches: VITE_CACHE_DIR=/some/dir npx vite
  cacheDir: process.env.VITE_CACHE_DIR || 'node_modules/.vite',
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1600,
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
