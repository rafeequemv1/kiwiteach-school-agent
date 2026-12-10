// Enforces the architecture's import rules, so they hold no matter who (or
// what) writes the code. Each rule says why it exists.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

const rules = [
  {
    files: /^apps\/web\//,
    forbid: [/^@kiwiteach\/db/, /^kysely/, /^pg($|\/)/, /^hono/, /^jose/],
    why: 'The browser calls the API; it never touches database or server code.',
  },
  {
    files: /^packages\/shared\/src\/(?!.*\.test\.ts$)/,
    forbid: [/^(?!zod$|\.\.?\/)/],
    why: 'shared runs in the browser and the Worker, so it may depend on zod only.',
  },
  {
    files: /^packages\/db\/src\//,
    forbid: [/^hono/, /^react/, /^@kiwiteach\/(?!db)/],
    why: 'db is the bottom layer: no web framework, UI or app code.',
  },
  {
    files: /^apps\/api\//,
    forbid: [/^react/, /^@supabase\//],
    why: 'The Worker verifies Supabase tokens with jose; it does not use client SDKs.',
  },
];

// Only these files may open the database. Everything else uses asUser() or
// inSchool(), so every query runs inside a transaction with the user's context.
const DB_ACCESS = /\.var\.db\(|\.get\(['"]db['"]\)|\bwithTenant\b|\bcreateDb\b/;
const DB_ACCESS_ALLOWED = ['apps/api/src/lib/tenant.ts', 'apps/api/src/middleware/db.ts'];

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
  const inWorker = file.startsWith('apps/api/src/');
  if (inWorker && !DB_ACCESS_ALLOWED.includes(file) && DB_ACCESS.test(text)) {
    problems.push(`${file}: opens the database directly. Use asUser() or inSchool().`);
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
console.log(`Boundaries: ${files.length} files checked, no violations.`);
