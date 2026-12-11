import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // The public website owns /; this app lives under /app (see scripts/assemble-assets.mjs).
  base: '/app/',
  plugins: [react(), tailwindcss()],
  // In development the API runs under `wrangler dev`; in production one Worker serves both.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  build: {
    rolldownOptions: {
      output: {
        // Libraries change far less often than our code. In their own chunk they
        // stay cached across deploys, so returning users re-download only the app.
        // PowerPoint export (pptxgenjs and its zip libraries) is left out of the
        // vendor chunk: it is imported only when a teacher downloads a deck.
        codeSplitting: {
          groups: [
            {
              name: 'vendor',
              test: /node_modules[\\/]\.pnpm[\\/](?!(pptxgenjs|jszip|pako|lie|immediate|setimmediate|readable-stream|image-size|https|queue|inherits|isarray|safe-buffer|string_decoder|util-deprecate|core-util-is|process-nextick-args)@)/,
            },
          ],
        },
      },
    },
  },
});
