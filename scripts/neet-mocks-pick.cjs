// Picks the NEET full mocks (apps/api/src/lib/neet-mocks.json) from the published past papers.
//
// Usage (from apps/api): export the in-syllabus question pool, then pick:
//   npx wrangler d1 execute kiwiteach --remote --json --command "select q.id, json_extract(q.meta,'$.chapter_subject') subj, json_extract(q.meta,'$.chapter_slug') ch, p.year, p.session from exam_papers p join exams e on e.id=p.exam_id join paper_questions pq on pq.paper_id=p.id join questions q on q.id=pq.question_id where e.slug='neet' and p.status='published' and q.status='verified' and json_extract(q.meta,'$.chapter_slug') is not null and coalesce(json_extract(q.meta,'$.old_chapter_removed'),0)=0" > pool.json
//   node ../../scripts/neet-mocks-pick.cjs pool.json src/lib/neet-mocks.json
//
// Each mock: 45 Physics, 45 Chemistry, 45 Botany, 45 Zoology; each chapter gets questions in
// proportion to its share of past questions (largest remainder); no question is used in two
// mocks; a chapter's questions are dealt across papers so each mock mixes years. Seeded, so the
// same pool gives the same mocks.
const fs = require('node:fs');

const MOCKS = 5;
const PER_SUBJECT = 45;
const SUBJECTS = ['Physics', 'Chemistry', 'Botany', 'Zoology'];

const [poolFile, outFile] = process.argv.slice(2);
const pool = JSON.parse(fs.readFileSync(poolFile, 'utf8'))[0].results;

let seed = 20261219;
function random() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function groupBy(list, key) {
  const groups = {};
  for (const item of list) {
    const k = key(item);
    if (!groups[k]) groups[k] = [];
    groups[k].push(item);
  }
  return groups;
}

/** How many questions of each chapter go into one mock. */
function quotas(byChapter) {
  const chapters = Object.keys(byChapter).sort();
  const total = chapters.reduce((n, c) => n + byChapter[c].length, 0);
  const rows = chapters.map((c) => {
    const exact = (PER_SUBJECT * byChapter[c].length) / total;
    return { chapter: c, exact, n: Math.floor(exact) };
  });
  const left = PER_SUBJECT - rows.reduce((n, r) => n + r.n, 0);
  const byRemainder = [...rows].sort((a, b) => b.exact - b.n - (a.exact - a.n));
  for (const r of byRemainder.slice(0, left)) r.n += 1;
  return rows;
}

/** A chapter's questions in an order that alternates between papers. */
function dealAcrossPapers(questions) {
  const byPaper = groupBy(shuffle([...questions]), (q) => `${q.year}-${q.session}`);
  const papers = shuffle(Object.keys(byPaper));
  const dealt = [];
  for (let k = 0; dealt.length < questions.length; k++) {
    const next = byPaper[papers[k % papers.length]].shift();
    if (next) dealt.push(next);
  }
  return dealt;
}

const mocks = Array.from({ length: MOCKS }, () => ({}));
for (const subject of SUBJECTS) {
  const byChapter = groupBy(
    pool.filter((q) => q.subj === subject),
    (q) => q.ch,
  );
  for (const { chapter, n } of quotas(byChapter)) {
    const dealt = dealAcrossPapers(byChapter[chapter]);
    if (dealt.length < n * MOCKS) {
      throw new Error(`${subject}/${chapter}: need ${n * MOCKS}, have ${dealt.length}`);
    }
    for (let m = 0; m < MOCKS; m++) {
      if (!mocks[m][subject]) mocks[m][subject] = [];
      mocks[m][subject].push(...dealt.slice(m * n, (m + 1) * n));
    }
  }
}

const out = mocks.map((m, i) => ({
  slug: `neet-full-mock-${i + 1}`,
  title: `NEET full mock test ${i + 1}`,
  ids: SUBJECTS.flatMap((s) => shuffle([...m[s]]).map((q) => q.id)),
}));
const all = out.flatMap((m) => m.ids);
if (new Set(all).size !== all.length) throw new Error('A question is in two mocks.');
fs.writeFileSync(outFile, `${JSON.stringify(out, null, 1)}\n`);
for (const m of out) console.log(m.slug, m.ids.length);
