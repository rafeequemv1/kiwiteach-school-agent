import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { serviceWorker } from './pwa/plugin';

export default defineConfig({
  // The public website owns /; this app lives under /app (see scripts/assemble-assets.mjs).
  base: '/app/',
  plugins: [react(), tailwindcss(), serviceWorker('/app/')],
  // In development the API runs under `wrangler dev`; in production one Worker serves both.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  build: {
    // Fonts stay files: the app's policy allows fonts from 'self' only, not data: URLs.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
    rolldownOptions: {
      output: {
        // Libraries change far less often than our code. In their own chunk they
        // stay cached across deploys, so returning users re-download only the app.
        // PowerPoint export (pptxgenjs and its zip libraries) is left out of the
        // vendor chunk: it is imported only when a teacher downloads a deck. So is
        // smiles-drawer (and chroma-js), loaded by the admin SMILES lab.
        // KaTeX (maths in questions and chat answers) gets a chunk of its own,
        // loaded with the first section that renders maths, not on first paint.
        codeSplitting: {
          groups: [
            {
              name: 'katex',
              test: /node_modules[\\/]\.pnpm[\\/]katex@/,
              priority: 2,
            },
            {
              name: 'smiles',
              test: /node_modules[\\/]\.pnpm[\\/](smiles-drawer|chroma-js)@/,
              priority: 2,
            },
            {
              name: 'vendor',
              priority: 1,
              test: /node_modules[\\/]\.pnpm[\\/](?!(pptxgenjs|smiles-drawer|chroma-js|jszip|pako|lie|immediate|setimmediate|readable-stream|image-size|https|queue|inherits|isarray|safe-buffer|string_decoder|util-deprecate|core-util-is|process-nextick-args)@)/,
            },
          ],
        },
      },
    },
  },
});
