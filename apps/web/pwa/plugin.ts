import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * Writes the service worker (pwa/sw.js) into the build as sw.js, with the
 * app shell to precache: the page, its entry script with everything that
 * script imports up front, their CSS and the self-hosted fonts. Sections
 * loaded later are cached the first time they are opened.
 */
export function serviceWorker(base: string): Plugin {
  return {
    name: 'kiwiteach-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const shell = new Set<string>();
      const visit = (name: string) => {
        const out = bundle[name];
        if (!out || shell.has(name)) return;
        shell.add(name);
        if (out.type === 'chunk') {
          for (const css of out.viteMetadata?.importedCss ?? []) shell.add(css);
          for (const imported of out.imports) visit(imported);
        }
      };
      for (const [name, out] of Object.entries(bundle)) {
        if (out.type === 'chunk' && out.isEntry) visit(name);
        // The app's own fonts; KaTeX's come with the maths chunk, when first needed.
        if (out.type === 'asset' && /\/(inter|lora)-.*\.woff2$/.test(name)) shell.add(name);
      }
      const files = [base, ...[...shell].sort().map((name) => `${base}${name}`)];
      const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 12);
      const source = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
        .replace('__VERSION__', version)
        .replace('__SHELL__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}
