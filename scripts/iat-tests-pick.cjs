// Picks the IAT mock test series (apps/api/src/lib/iat-tests.json) from KiwiTeach's own
// verified IAT questions (upload set kt-iat-bank-1).
//
// Usage (from apps/api): export the questions and how often each chapter was asked, then pick:
//   npx wrangler d1 execute kiwiteach --remote --json --command "select q.id, q.subject subj, json_extract(q.meta,'$.chapter_slug') ch, json_extract(q.meta,'$.chapter') name, json_extract(q.meta,'$.chapter_class') cls, json_extract(q.meta,'$.concept') concept, json_extract(q.meta,'$.quality') quality, q.difficulty diff, q.visual_type vis from questions q where json_extract(q.meta,'$.upload_set')='kt-iat-bank-1' and q.status='verified'" > pool.json
//   npx wrangler d1 execute kiwiteach --remote --json --command "select q.subject subj, json_extract(q.meta,'$.chapter_slug') ch, count(*) n from exam_papers p join exams e on e.id=p.exam_id join paper_questions pq on pq.paper_id=p.id join questions q on q.id=pq.question_id where e.slug='iiser-iat' and p.status='published' group by 1,2" > asked.json
//   node ../../scripts/iat-tests-pick.cjs pool.json asked.json src/lib/iat-tests.json
//
// Rules: a full mock is 15 questions a subject in paper order (Biology, Chemistry, Mathematics,
// Physics), at most two from a chapter and never two on one concept, with chapters weighted by
// their share of the real IAT papers and the easy/medium/hard mix of the whole set. A subject
// test is 15 questions the same way. A chapter test is what is left of the chapter, best first,
// at most 25. No question is in two tests. Seeded, so the same pool gives the same tests.
const fs = require('node:fs');

const SUBJECTS = ['biology', 'chemistry', 'mathematics', 'physics'];
const MOCKS = 10;
const SUBJECT_TESTS = 4;
const PER_SUBJECT = 15;
const CHAPTER_MIN = 8;
const CHAPTER_MAX = 25;

const [poolFile, askedFile, outFile] = process.argv.slice(2);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))[0].results;
const pool = read(poolFile);
const asked = new Map(read(askedFile).map((r) => [`${r.subj}/${r.ch}`, r.n]));
const byId = new Map(pool.map((q) => [q.id, q]));

let seed = 20261224;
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
/** Largest-remainder shares of `total` over `weights`. */
function shares(weights, total) {
  const sum = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map(Math.floor);
  const order = exact.map((e, i) => [e - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  let left = total - out.reduce((a, b) => a + b, 0);
  for (const [, i] of order) if (left-- > 0) out[i]++;
  return out;
}

function stats(ids) {
  const rows = ids.map((id) => byId.get(id));
  const count = (f) => rows.filter(f).length;
  return {
    easy: count((q) => q.diff === 'easy'),
    medium: count((q) => q.diff === 'medium'),
    hard: count((q) => q.diff === 'hard'),
    class11: count((q) => Number(q.cls) === 11),
    class12: count((q) => Number(q.cls) === 12),
    chapters: new Set(rows.map((q) => `${q.subj}/${q.ch}`)).size,
  };
}

const used = new Set();
const LEVELS = ['easy', 'medium', 'hard'];
const papers = MOCKS + SUBJECT_TESTS;
const sets = {};
for (const subject of SUBJECTS) {
  const rows = pool.filter((q) => q.subj === subject);
  const chapters = [...new Set(rows.map((q) => q.ch))].sort();
  const size = (ch) => rows.filter((q) => q.ch === ch).length;
  // How many of a chapter's questions all the papers use: its share of the real papers (one more
  // than was asked, so an unasked chapter still appears), leaving enough for its chapter test.
  const wanted = shares(
    chapters.map((ch) => (asked.get(`${subject}/${ch}`) ?? 0) + 1),
    papers * PER_SUBJECT,
  );
  const room = chapters.map((ch) => size(ch) - CHAPTER_MIN);
  const quota = wanted.map((w, i) => Math.min(w, room[i], papers * 2));
  let short = papers * PER_SUBJECT - quota.reduce((a, b) => a + b, 0);
  while (short > 0) {
    const i = chapters
      .map((_, k) => [Math.min(room[k], papers * 2) - quota[k], k])
      .sort((a, b) => b[0] - a[0])[0];
    if (i[0] <= 0) throw new Error(`${subject}: not enough questions`);
    quota[i[1]]++;
    short--;
  }
  // Deal the chapter slots round the papers: a chapter's slots land in different papers.
  const slots = Array.from({ length: papers }, () => []);
  const order = chapters.map((ch, i) => [ch, quota[i]]).sort((a, b) => b[1] - a[1]);
  let at = 0;
  for (const [ch, n] of order) for (let k = 0; k < n; k++) slots[at++ % papers].push(ch);
  const mix = shares(
    LEVELS.map((d) => rows.filter((q) => q.diff === d).length),
    PER_SUBJECT,
  );
  sets[subject] = slots.map((list) => {
    const need = Object.fromEntries(LEVELS.map((d, i) => [d, mix[i]]));
    const concepts = new Set();
    const picked = [];
    // Chapters with the fewest choices first.
    const rank = (ch) => rows.filter((q) => q.ch === ch && !used.has(q.id)).length;
    for (const ch of shuffle(list).sort((a, b) => rank(a) - rank(b))) {
      const options = shuffle(
        rows.filter((q) => q.ch === ch && !used.has(q.id) && !concepts.has(`${ch}/${q.concept}`)),
      ).sort((a, b) => need[b.diff] - need[a.diff] || b.quality - a.quality);
      const q = options[0];
      if (!q) throw new Error(`${subject}/${ch}: nothing left`);
      used.add(q.id);
      concepts.add(`${ch}/${q.concept}`);
      need[q.diff]--;
      picked.push(q.id);
    }
    return shuffle(picked);
  });
}

const title = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const tests = [];
for (let m = 0; m < MOCKS; m++) {
  const ids = SUBJECTS.flatMap((s) => sets[s][m]);
  tests.push({
    slug: `iat-full-mock-${m + 1}`,
    kind: 'full',
    title: `IAT mock test ${m + 1}`,
    ids,
    stats: stats(ids),
  });
}
for (const s of SUBJECTS) {
  for (let t = 0; t < SUBJECT_TESTS; t++) {
    const ids = sets[s][MOCKS + t];
    tests.push({
      slug: `iat-${s}-test-${t + 1}`,
      kind: 'subject',
      subject: s,
      title: `IAT ${title(s)} test ${t + 1}`,
      ids,
      stats: stats(ids),
    });
  }
}
const chapters = {};
for (const q of pool) {
  if (used.has(q.id)) continue;
  const key = `${q.subj}/${q.ch}`;
  chapters[key] ??= [];
  chapters[key].push(q);
}
for (const key of Object.keys(chapters).sort()) {
  const rows = shuffle(chapters[key])
    .sort((a, b) => b.quality - a.quality)
    .slice(0, CHAPTER_MAX);
  if (rows.length < CHAPTER_MIN) throw new Error(`${key}: only ${rows.length} left`);
  // Easier questions first, as a practice set runs.
  rows.sort((a, b) => LEVELS.indexOf(a.diff) - LEVELS.indexOf(b.diff));
  const [subject, chapter] = key.split('/');
  const ids = rows.map((q) => q.id);
  tests.push({
    slug: `iat-chapter-${subject}-${chapter}`,
    kind: 'chapter',
    subject,
    chapter,
    name: rows[0].name,
    title: `${rows[0].name} IAT chapter test`,
    ids,
    stats: stats(ids),
  });
}
const all = tests.flatMap((t) => t.ids);
if (new Set(all).size !== all.length) throw new Error('A question is in two tests.');
fs.writeFileSync(outFile, `${JSON.stringify(tests, null, 1)}\n`);
console.log(
  `${tests.length} tests, ${all.length} questions`,
  tests.filter((t) => t.kind === 'full').map((t) => t.stats),
);
