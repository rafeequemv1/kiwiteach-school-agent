import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { staticGraphPlugin } from './src/seo/staticGraphPlugin';

// The public KiwiTeach website, imported from the old app as it was (see
// docs/decisions/0004-public-site.md). Every route has its own HTML page so
// search engines see its title, description and text before any script runs.
const root = path.dirname(fileURLToPath(import.meta.url));

function htmlPages(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    if (['node_modules', 'dist', 'public', 'src'].includes(name)) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) found.push(...htmlPages(full));
    else if (name === 'index.html') found.push(full);
  }
  return found;
}

const input = Object.fromEntries(
  htmlPages(root).map((file) => {
    const route = path.relative(root, path.dirname(file)) || 'home';
    return [`page-${route.replace(/[^a-z0-9]+/gi, '-')}`, file];
  }),
);

export default defineConfig({
  plugins: [react(), tailwindcss(), staticGraphPlugin()],
  resolve: { alias: { '@': path.resolve(root, 'src') } },
  // In development the API runs under `wrangler dev`.
  server: { port: 5191, proxy: { '/api': 'http://localhost:8787' } },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      input,
      output: {
        // Libraries in their own long-cached chunks, as before the move to Vite 8.
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'vendor-math', test: /node_modules[\\/]katex[\\/]/ },
            {
              name: 'vendor-motion',
              test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/,
            },
            { name: 'vendor-icons', test: /node_modules[\\/]lucide-react[\\/]/ },
          ],
        },
      },
    },
  },
});
