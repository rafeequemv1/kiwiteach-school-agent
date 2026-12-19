// Counts, for every NCERT section, the NEET past-paper questions that test it, and writes
// apps/api/src/lib/neet-ncert-sections.json (used by the chapter pages and
// /neet/most-repeated-topics).
//
// Usage (from apps/api): export the questions, then count:
//   npx wrangler d1 execute kiwiteach --remote --json --command "select q.id, json_extract(q.meta,'$.chapter_subject') subj, json_extract(q.meta,'$.chapter_slug') ch, json_extract(q.meta,'$.chapter') chname, coalesce(json_extract(q.meta,'$.old_chapter_removed'),0) removed, p.year, q.ncert_source ncert from exam_papers p join exams e on e.id=p.exam_id join paper_questions pq on pq.paper_id=p.id join questions q on q.id=pq.question_id where e.slug='neet' and p.status='published' and q.status='verified'" > all.json
//   node ../../scripts/neet-ncert-sections.cjs all.json src/lib/neet-ncert-sections.json
//
// Each question's NCERT source reads like "NCERT Class 12 Physics, Chapter 7 Alternating
// Current, Section 7.7 Power in AC Circuit: The Power Factor". A question is counted under the
// section it cites (the first, when it cites two). Sources that are not in a current NCERT
// section ("Not in the current NCERT textbook ...") and questions of removed chapters are left
// out. A section belongs to the chapter most of its questions are tagged to.
const fs = require('node:fs');

const [inFile, outFile] = process.argv.slice(2);
const rows = JSON.parse(fs.readFileSync(inFile, 'utf8'))[0].results.filter(
  (q) => q.subj && !q.removed,
);
const SOURCE =
  /^NCERT Class (11|12) (Physics|Chemistry|Biology)(?: Part I{1,2})?, (?:Chapter|Unit) (\d+)(?: ([^,]+(?:, [^,S][^,]*)?))?, Sections? (\d+(?:\.\d+)*)\.? (.+)$/;
const clean = (t) =>
  t
    .replace(/\s*\(.*$/, '')
    .split(
      /;| and \d+\.\d|,? and Section | Section \d|, \d+\.\d+| Example \d|, Table| Fig|, \d\. /,
    )[0]
    .replace(/[:.,\s]+$/, '')
    .trim();

const sections = new Map();
let counted = 0;
for (const q of rows) {
  const m = String(q.ncert ?? '').match(SOURCE);
  if (!m) continue;
  counted++;
  const key = `${m[1]}|${m[2]}|${m[3]}|${m[5]}`;
  if (!sections.has(key))
    sections.set(key, {
      cls: Number(m[1]),
      book: m[2],
      section: m[5],
      titles: new Map(),
      tags: new Map(),
      years: new Set(),
      n: 0,
    });
  const e = sections.get(key);
  const title = clean(m[6]);
  e.titles.set(title, (e.titles.get(title) ?? 0) + 1);
  const tag = `${q.subj.toLowerCase()}/${q.ch}`;
  e.tags.set(tag, (e.tags.get(tag) ?? 0) + 1);
  e.years.add(q.year);
  e.n++;
}

const top = (map) => [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
const sectionOrder = (a, b) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++)
    if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1);
  return 0;
};
const out = [...sections.values()]
  .map((e) => ({
    chapter: top(e.tags),
    cls: e.cls,
    book: e.book,
    section: e.section,
    title: top(e.titles),
    years: [...e.years].sort((a, b) => a - b),
    questions: e.n,
  }))
  .sort((a, b) => a.chapter.localeCompare(b.chapter) || sectionOrder(a.section, b.section));
fs.writeFileSync(outFile, `${JSON.stringify(out, null, 1)}\n`);
console.log(`${counted} of ${rows.length} questions counted in ${out.length} sections`);
