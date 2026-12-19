import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { siteNodesFor } from './structuredData';

const LD_JSON = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/;
/** Types the build owns: a page's own copy of one is replaced, so each appears once. */
const OWNED = new Set(['Organization', 'WebSite', 'FAQPage', 'SoftwareApplication']);

type Node = Record<string, unknown>;

function owned(node: Node): boolean {
  const types = ([] as unknown[]).concat(node['@type']);
  return types.some((t) => typeof t === 'string' && OWNED.has(t));
}

/** JSON for inside a <script>: no "</script>" or "<!--" can end it early. */
const scriptJson = (value: unknown) => JSON.stringify(value, null, 2).replace(/</g, '\\u003c');

/** One page's HTML with the site-wide nodes merged into its JSON-LD graph. */
export function withSiteGraph(html: string, pagePath: string, modified?: string): string {
  if (/<meta name="robots" content="noindex/i.test(html)) return html;
  const added = siteNodesFor(pagePath);
  const match = html.match(LD_JSON);
  const existing = match ? (JSON.parse(match[1]) as { '@graph'?: Node[] } & Node) : null;
  const own = (
    existing ? (existing['@graph'] ?? [existing]).filter((node) => !owned(node)) : []
  ).map((node) =>
    modified && node['@type'] === 'WebPage' && !node.dateModified
      ? { ...node, dateModified: modified }
      : node,
  );
  const graph = { '@context': 'https://schema.org', '@graph': [...added, ...own] };
  const script = `<script type="application/ld+json">${scriptJson(graph)}</script>`;
  return match
    ? html.replace(LD_JSON, () => script)
    : html.replace('</head>', `${script}\n  </head>`);
}

/** When a page's source HTML last changed, from git (YYYY-MM-DD), or undefined. */
function lastChanged(file: string): string | undefined {
  if (!existsSync(file)) return undefined;
  try {
    const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', file], {
      encoding: 'utf8',
    }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
  } catch {
    return undefined;
  }
}

function htmlFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) found.push(...htmlFiles(full));
    else if (name === 'index.html') found.push(full);
  }
  return found;
}

/**
 * Adds the site-wide structured data (seo/structuredData.ts) to every built
 * page, the React-rendered ones and the static ones copied from public/,
 * merged into the page's own JSON-LD graph. Crawlers that do not run
 * JavaScript then get one consistent Organization, WebSite and, where the
 * page shows one, FAQ. Each WebPage gets dateModified: when its source HTML
 * last changed in git. Pages marked noindex (sign-in) are left alone.
 */
export function staticGraphPlugin(): Plugin {
  let outDir = '';
  let root = '';
  return {
    name: 'kiwiteach-static-graph',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      root = config.root;
    },
    closeBundle() {
      for (const file of htmlFiles(outDir)) {
        const dir = path.relative(outDir, path.dirname(file)).split(path.sep).join('/');
        const html = readFileSync(file, 'utf8');
        const modified = lastChanged(path.join(root, dir, 'index.html'));
        const next = withSiteGraph(html, dir ? `/${dir}` : '/', modified);
        if (next !== html) writeFileSync(file, next);
      }
    },
  };
}
