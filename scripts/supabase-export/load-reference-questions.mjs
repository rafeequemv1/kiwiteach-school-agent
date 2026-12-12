// Loads the old reference question bank from the Supabase archive into D1.
//
//   node scripts/supabase-export/load-reference-questions.mjs <dir> [--sql-only] [--remote]
//
// <dir> holds reference_questions.ndjson from the archive bucket (tables/).
// Rows keep their old ids (so running twice adds nothing) and become
// import_format 'archive'. The year, exam, paper code and question number come
// from the old metadata; the collection is kept when it still exists, and the
// chapter is matched by name within it. Figures stay at their old https
// addresses (the public reference-question-images bucket is in R2 at
// /files/reference-question-images/...). --sql-only writes the SQL file and
// stops. The old study_materials rows are not loaded (see decision 0023).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!dir) throw new Error('Usage: load-reference-questions.mjs <dir> [--sql-only] [--remote]');
const remote = process.argv.includes('--remote');
const source = join(dir, 'reference_questions.ndjson');
if (!existsSync(source)) throw new Error(`${source} not found`);
const rows = readFileSync(source, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line));

// The same stem hash as packages/shared/src/content-tools.ts (normaliseStem + cyrb53).
function stemHash(text) {
  const s = String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/<[^>]*>/g, ' ')
    .replace(/\\(?:text|mathrm|mathbf|mathit|ce|left|right|displaystyle|quad|,|;|!)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, '');
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replaceAll("'", "''")}'`);
const text = (v, max) => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s ? s.slice(0, max) : null;
};
const seconds = (iso) => (iso ? Math.floor(Date.parse(iso) / 1000) : Math.floor(Date.now() / 1000));
const TYPES = {
  mcq: 'mcq',
  assertion: 'assertion',
  assertion_reason: 'assertion',
  reasoning: 'assertion',
  statements: 'statements',
  statement_based: 'statements',
  match: 'matching',
  matching: 'matching',
};
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const sql = [];
let skipped = 0;
for (const r of rows) {
  const stem = text(r.question_text, 20_000);
  if (!stem || !/^[0-9a-f-]{36}$/.test(String(r.id))) {
    skipped++;
    continue;
  }
  const meta = r.metadata && typeof r.metadata === 'object' ? r.metadata : {};
  const raw = Array.isArray(r.options)
    ? r.options
    : [r.choice_a, r.choice_b, r.choice_c, r.choice_d];
  const options = raw
    .map((o) => text(typeof o === 'string' ? o : (o?.text ?? o?.html ?? ''), 5_000))
    .filter(Boolean)
    .slice(0, 6);
  const index = Number.isInteger(r.correct_index) ? r.correct_index : null;
  const correct = index !== null && index >= 0 && index < options.length ? index : null;
  const difficulty =
    DIFFICULTIES.find((d) => d.toLowerCase() === String(r.difficulty ?? '').toLowerCase()) ?? null;
  const year = Number(meta.year);
  const image =
    typeof r.image_url === 'string' && /^https:\/\/\S+$/.test(r.image_url) ? r.image_url : null;
  const kb = /^[0-9a-f-]{36}$/.test(String(r.kb_id ?? '')) ? r.kb_id : null;
  const chapterName = text(r.chapter_name, 200);
  const kbSql = kb ? `(select id from knowledge_bases where id = ${q(kb)})` : 'NULL';
  const chapterSql =
    kb && chapterName
      ? `(select id from chapters where kb_id = ${q(kb)} and lower(name) = lower(${q(chapterName)}) limit 1)`
      : 'NULL';
  sql.push(
    `insert or ignore into reference_questions (id, kb_id, chapter_id, question_text, options, correct_index,
  explanation, question_type, difficulty, subject_name, chapter_name, topic_tag, exam, year, paper_code,
  source_number, source_name, import_format, image_url, stem_hash, created_at, updated_at)
values (${q(r.id)}, ${kbSql}, ${chapterSql}, ${q(stem)}, ${q(JSON.stringify(options))}, ${correct ?? 'NULL'},
  ${q(text(r.explanation, 20_000))}, ${q(TYPES[String(r.question_type ?? '').toLowerCase()] ?? 'mcq')},
  ${q(difficulty)}, ${q(text(r.subject_name, 80))}, ${q(chapterName)}, ${q(text(r.topic_tag, 200))},
  ${q(text(meta.source_exam, 80))}, ${Number.isInteger(year) && year >= 1980 && year <= 2100 ? year : 'NULL'},
  ${q(text(meta.paper_code, 40))}, ${q(text(String(meta.source_question_number ?? ''), 20))},
  ${q(text(r.source_doc_name, 200))}, 'archive', ${q(image)}, ${q(stemHash(stem))},
  ${seconds(r.created_at)}, ${seconds(r.updated_at ?? r.created_at)});`,
  );
}
const file = join(dir, 'reference-questions.sql');
writeFileSync(file, `${sql.join('\n')}\n`);
console.log(`${sql.length} reference questions (${skipped} without text skipped) -> ${file}`);
if (process.argv.includes('--sql-only')) process.exit(0);
execFileSync(
  'pnpm',
  [
    '--filter',
    '@kiwiteach/api',
    'exec',
    'wrangler',
    'd1',
    'execute',
    'DB',
    remote ? '--remote' : '--local',
    '--file',
    file,
  ],
  { stdio: ['ignore', 'inherit', 'inherit'] },
);
