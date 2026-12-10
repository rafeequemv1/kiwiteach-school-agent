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
        codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] },
      },
    },
  },
});
