// Picks the NEET chapter tests and subject tests (apps/api/src/lib/neet-tests.json) from the
// published past papers, and the stats shown for the full mocks.
//
// Usage (from apps/api): export the in-syllabus question pool, then pick:
//   npx wrangler d1 execute kiwiteach --remote --json --command "select q.id, json_extract(q.meta,'$.chapter_subject') subj, json_extract(q.meta,'$.chapter_slug') ch, json_extract(q.meta,'$.chapter') chname, json_extract(q.meta,'$.chapter_class') cls, q.difficulty diff, p.year, p.session from exam_papers p join exams e on e.id=p.exam_id join paper_questions pq on pq.paper_id=p.id join questions q on q.id=pq.question_id where e.slug='neet' and p.status='published' and q.status='verified' and json_extract(q.meta,'$.chapter_slug') is not null and coalesce(json_extract(q.meta,'$.old_chapter_removed'),0)=0" > pool.json
//   node ../../scripts/neet-tests-pick.cjs pool.json src/lib/neet-tests.json
//
// Rules: questions in the full mocks are left out, so the mocks stay unseen. A chapter test is
// the chapter's newest questions, at most 45, and only chapters with at least 10 get one. A
// subject test is 45 questions from one subject, chapters in proportion to their share of past
// questions (largest remainder); the three tests of a subject share no question. Seeded, so the
// same pool gives the same tests.
const fs = require('node:fs');
const path = require('node:path');

const SUBJECTS = ['Physics', 'Chemistry', 'Botany', 'Zoology'];
const CHAPTER_MAX = 45;
const CHAPTER_MIN = 10;
const SUBJECT_TESTS = 3;
const PER_SUBJECT_TEST = 45;

const [poolFile, outFile] = process.argv.slice(2);
const pool = JSON.parse(fs.readFileSync(poolFile, 'utf8'))[0].results;
const mocks = JSON.parse(
  fs.readFileSync(path.join(path.dirname(outFile), 'neet-mocks.json'), 'utf8'),
);
const mockIds = new Set(mocks.flatMap((m) => m.ids));
const byId = new Map(pool.map((q) => [q.id, q]));

let seed = 20261220;
function random() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Difficulty, class and year spread of a list of question ids. */
function stats(ids) {
  const rows = ids.map((id) => byId.get(id)).filter(Boolean);
  const count = (f) => rows.filter(f).length;
  const years = rows.map((q) => q.year);
  return {
    easy: count((q) => q.diff === 'easy'),
    medium: count((q) => q.diff === 'medium'),
    hard: count((q) => q.diff === 'hard'),
    class11: count((q) => Number(q.cls) === 11),
    class12: count((q) => Number(q.cls) === 12),
    chapters: new Set(rows.map((q) => `${q.subj}/${q.ch}`)).size,
    from: Math.min(...years),
    to: Math.max(...years),
  };
}

const free = pool.filter((q) => !mockIds.has(q.id));
const tests = [];

// Subject tests.
for (const subject of SUBJECTS) {
  const rows = free.filter((q) => q.subj === subject);
  const chapters = {};
  for (const q of rows) {
    if (!chapters[q.ch]) chapters[q.ch] = [];
    chapters[q.ch].push(q);
  }
  for (const ch of Object.keys(chapters)) chapters[ch] = shuffle(chapters[ch]);
  const total = rows.length;
  const used = new Set();
  for (let t = 1; t <= SUBJECT_TESTS; t++) {
    const shares = Object.keys(chapters).map((ch) => {
      const exact = (chapters[ch].length / total) * PER_SUBJECT_TEST;
      return { ch, n: Math.floor(exact), rest: exact - Math.floor(exact) };
    });
    let left = PER_SUBJECT_TEST - shares.reduce((n, s) => n + s.n, 0);
    for (const s of [...shares].sort((a, b) => b.rest - a.rest || a.ch.localeCompare(b.ch))) {
      if (left <= 0) break;
      s.n++;
      left--;
    }
    const ids = [];
    for (const s of shares) {
      const queue = chapters[s.ch].filter((q) => !used.has(q.id));
      for (const q of queue.slice(0, s.n)) {
        ids.push(q.id);
        used.add(q.id);
      }
    }
    // A chapter that ran out leaves a gap: fill it from the largest chapters left.
    const spare = shuffle(rows.filter((q) => !used.has(q.id)));
    while (ids.length < PER_SUBJECT_TEST && spare.length) {
      const q = spare.shift();
      ids.push(q.id);
      used.add(q.id);
    }
    // Paper order inside a test: Class 11 chapters first, then Class 12, as a revision runs.
    ids.sort((a, b) => {
      const qa = byId.get(a);
      const qb = byId.get(b);
      return Number(qa.cls) - Number(qb.cls) || qa.ch.localeCompare(qb.ch) || qb.year - qa.year;
    });
    tests.push({
      slug: `neet-${subject.toLowerCase()}-test-${t}`,
      kind: 'subject',
      subject: subject.toLowerCase(),
      title: `NEET ${subject} test ${t}`,
      ids,
      stats: stats(ids),
    });
  }
}

// Chapter tests.
const chapterRows = {};
for (const q of free) {
  const key = `${q.subj.toLowerCase()}/${q.ch}`;
  if (!chapterRows[key]) chapterRows[key] = [];
  chapterRows[key].push(q);
}
for (const key of Object.keys(chapterRows).sort()) {
  const rows = chapterRows[key];
  if (rows.length < CHAPTER_MIN) continue;
  const ids = [...rows]
    .sort((a, b) => b.year - a.year || a.id.localeCompare(b.id))
    .slice(0, CHAPTER_MAX)
    .map((q) => q.id);
  const [subject, chapter] = key.split('/');
  tests.push({
    slug: `neet-chapter-${subject}-${chapter}`,
    kind: 'chapter',
    subject,
    chapter,
    title: `${rows[0].chname} chapter test`,
    ids,
    stats: stats(ids),
  });
}

const mockStats = mocks.map((m) => ({ slug: m.slug, stats: stats(m.ids) }));
fs.writeFileSync(outFile, `${JSON.stringify({ tests, mocks: mockStats }, null, 1)}\n`);
const kinds = tests.reduce((n, t) => ({ ...n, [t.kind]: (n[t.kind] || 0) + 1 }), {});
const skipped = Object.keys(chapterRows).filter((k) => chapterRows[k].length < CHAPTER_MIN);
console.log(kinds, `chapters without a test: ${skipped.join(', ') || 'none'}`);
