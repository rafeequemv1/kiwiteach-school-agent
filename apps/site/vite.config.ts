import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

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

function manualChunks(id: string): string | undefined {
  const normalized = id.replace(/\\/g, '/');
  if (!normalized.includes('/node_modules/')) return undefined;
  if (normalized.includes('/node_modules/react/') || normalized.includes('/node_modules/react-dom/')) {
    return 'vendor-react';
  }
  if (normalized.includes('/node_modules/jspdf/')) return 'vendor-pdf-export';
  if (normalized.includes('/node_modules/katex/')) return 'vendor-math';
  if (normalized.includes('/node_modules/motion/')) return 'vendor-motion';
  if (normalized.includes('/node_modules/lucide-react/')) return 'vendor-icons';
  return undefined;
}

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(root, 'src') } },
  // In development the API runs under `wrangler dev`.
  server: { port: 5191, proxy: { '/api': 'http://localhost:8787' } },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
    rollupOptions: { input, output: { manualChunks } },
  },
});
