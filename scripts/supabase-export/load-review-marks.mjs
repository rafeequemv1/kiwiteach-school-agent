// Loads the old reviewers' marks from the Supabase archive into D1.
//
//   node scripts/supabase-export/load-review-marks.mjs <dir> [--remote]
//
// <dir> holds users.ndjson, profiles.ndjson and question_bank_review_marks.ndjson
// from the archive bucket (tables/). Old accounts are matched by email: each
// reviewer gets a user row (or keeps the one they already have, if they have
// signed in) and the reviewer role, so signing in with the same email brings
// back their history. Marks keep their old ids; marks on questions that no
// longer exist are skipped. Safe to run twice.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!dir) throw new Error('Usage: load-review-marks.mjs <dir> [--remote]');
const remote = process.argv.includes('--remote');
const rows = (name) =>
  readFileSync(join(dir, `${name}.ndjson`), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replaceAll("'", "''")}'`);
const seconds = (iso) => (iso ? Math.floor(Date.parse(iso) / 1000) : 'NULL');
const bit = (v) => (v ? 1 : 0);

const users = new Map(rows('users').map((u) => [u.id, u]));
const profiles = new Map(rows('profiles').map((p) => [p.id, p]));
const marks = rows('question_bank_review_marks');

const emailOf = new Map();
for (const reviewerId of new Set(marks.map((m) => m.reviewer_id))) {
  const email = String(users.get(reviewerId)?.username ?? '')
    .trim()
    .toLowerCase();
  if (!email.includes('@')) throw new Error(`Reviewer ${reviewerId} has no email in the archive`);
  emailOf.set(reviewerId, email);
}

const sql = [];
for (const [oldId, email] of emailOf) {
  const name = profiles.get(oldId)?.full_name?.trim() || null;
  sql.push(
    `insert or ignore into users (id, email, display_name, account_type) values (${q(crypto.randomUUID())}, ${q(email)}, ${q(name?.slice(0, 120) ?? null)}, 'teacher');`,
    `insert or ignore into platform_roles (user_id, role) select id, 'reviewer' from users where email = ${q(email)};`,
  );
}
for (const m of marks) {
  const reviewer = `(select id from users where email = ${q(emailOf.get(m.reviewer_id))})`;
  const status = ['open', 'approved', 'dismissed'].includes(m.admin_status)
    ? m.admin_status
    : 'open';
  const difficulty = ['Easy', 'Medium', 'Hard'].includes(m.reviewer_difficulty)
    ? m.reviewer_difficulty
    : null;
  sql.push(
    `insert or ignore into question_review_marks (id, question_id, reviewer_id, mark_wrong, mark_out_of_syllabus,
  mark_latex_issue, mark_figure_issue, mark_choices_issue, mark_wrong_answer_key, mark_looks_good, notes,
  quality_rating, difficulty, review_started_at, review_duration_ms, admin_status, created_at, updated_at)
select ${q(m.id)}, ${q(m.question_id)}, ${reviewer}, ${bit(m.mark_wrong)}, ${bit(m.mark_out_of_syllabus)},
  ${bit(m.mark_latex_issue)}, ${bit(m.mark_figure_issue)}, ${bit(m.mark_choices_issue)}, ${bit(m.mark_wrong_answer_key)},
  ${bit(m.mark_looks_good)}, ${q(m.notes ? String(m.notes).slice(0, 2000) : null)}, ${m.quality_rating ?? 'NULL'}, ${q(difficulty)},
  ${seconds(m.review_started_at)}, ${m.review_duration_ms ?? 'NULL'}, ${q(status)}, ${seconds(m.created_at)}, ${seconds(m.updated_at)}
where exists (select 1 from question_bank_neet where id = ${q(m.question_id)});`,
  );
}
const file = join(dir, 'review-marks.sql');
writeFileSync(file, `${sql.join('\n')}\n`);
console.log(`${emailOf.size} reviewers, ${marks.length} marks -> ${file}`);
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
