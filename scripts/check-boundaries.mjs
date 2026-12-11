// Enforces the architecture's import rules, so they hold no matter who (or
// what) writes the code. Each rule says why it exists.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

const rules = [
  {
    files: /^apps\/web\//,
    forbid: [/^@kiwiteach\/db/, /^kysely/, /^hono/, /^jose/],
    why: 'The browser calls the API; it never touches database or server code.',
  },
  {
    files: /^apps\/site\//,
    forbid: [/^@kiwiteach\/db/, /^kysely/, /^hono/, /^@supabase\//],
    why: 'The public site reads its data from the API (or JSON built in); no database or Supabase.',
  },
  {
    files: /^packages\/shared\/src\/(?!.*\.test\.ts$)/,
    forbid: [/^(?!zod$|\.\.?\/)/],
    why: 'shared runs in the browser and the Worker, so it may depend on zod only.',
  },
  {
    files: /^packages\/questions\/src\//,
    forbid: [/^(?!katex($|\/)|\.\.?\/)/],
    why: 'questions renders text in the browser for the site and the app: KaTeX only.',
  },
  {
    files: /^packages\/db\/src\//,
    forbid: [/^hono/, /^react/, /^@kiwiteach\/(?!db)/],
    why: 'db is the bottom layer: no web framework, UI or app code.',
  },
  {
    files: /^apps\/api\//,
    forbid: [/^react/, /^@supabase\//, /^pg($|\/)/],
    why: 'The Worker runs on Cloudflare only: D1 for data, its own sign-in, no client SDKs.',
  },
];

// Only lib/tenant.ts may open the guarded database; everything else goes
// through asUser() or inSchool(), so every query passes the tenant guard.
// Only the sign-in code under src/auth/ may open the sign-in tables.
const access = [
  {
    pattern: /\bcreateDb\b/,
    allowed: (f) => f === 'apps/api/src/lib/tenant.ts',
    why: 'opens the guarded database directly. Use asUser() or inSchool().',
  },
  {
    pattern: /\benv\.DB\b/,
    allowed: (f) =>
      f === 'apps/api/src/lib/tenant.ts' ||
      f === 'apps/api/src/index.ts' ||
      f.startsWith('apps/api/src/auth/'),
    why: 'uses the raw D1 binding, which skips the tenant guard. Use asUser() or inSchool().',
  },
  {
    pattern: /\bcreateAuthDb\b/,
    allowed: (f) => f.startsWith('apps/api/src/auth/'),
    why: 'reads sign-in tables. Only code under src/auth/ may.',
  },
  {
    // The guard cannot see inside raw SQL, so raw fragments must not name tables.
    pattern: /sql(<[^>]*>)?`[^`]*\b(from|join|into|update)\s+\w/i,
    allowed: () => false,
    why: 'has raw SQL that reads or writes a table. Use the query builder so the tenant guard sees it.',
  },
];
const IMPORT =
  /\bfrom\s+['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]|\bimport\s+['"]([^'"]+)['"]/g;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => /^(apps|packages)\/.+\.(ts|tsx|mjs)$/.test(f) && existsSync(f));

const packageRoot = (file) => file.split('/').slice(0, 2).join('/');
const problems = [];

for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(IMPORT)) {
    const spec = match[1] ?? match[2] ?? match[3];
    for (const rule of rules) {
      if (rule.files.test(file) && rule.forbid.some((re) => re.test(spec))) {
        problems.push(`${file}: imports "${spec}". ${rule.why}`);
      }
    }
    if (spec.startsWith('.')) {
      const target = normalize(join(dirname(file), spec));
      if (relative(packageRoot(file), target).startsWith('..')) {
        problems.push(`${file}: imports "${spec}" across packages. Use the @kiwiteach/* name.`);
      }
    }
  }
  if (file.startsWith('apps/api/src/')) {
    for (const rule of access) {
      if (!rule.allowed(file) && rule.pattern.test(text)) problems.push(`${file}: ${rule.why}`);
    }
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
console.log(`Boundaries: ${files.length} files checked, no violations.`);
