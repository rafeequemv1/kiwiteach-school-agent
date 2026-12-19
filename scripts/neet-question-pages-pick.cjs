// Picks the NEET past-paper questions that get their own public page
// (/neet/questions/<slug>) and writes apps/api/src/lib/neet-question-pages.json.
//
// Usage (from apps/api): export the pool, then pick:
//   npx wrangler d1 execute kiwiteach --remote --json --command "select q.id, json_extract(q.meta,'$.chapter_subject') subj, json_extract(q.meta,'$.chapter_slug') ch, p.year, (q.images is not null and q.images not in ('[]','')) img, q.images imgs, substr(q.stem,1,300) stem from exam_papers p join exams e on e.id=p.exam_id join paper_questions pq on pq.paper_id=p.id join questions q on q.id=pq.question_id where e.slug='neet' and p.status='published' and q.status='verified' and json_extract(q.meta,'$.chapter_slug') is not null and coalesce(json_extract(q.meta,'$.old_chapter_removed'),0)=0" > pool.json
//   node ../../scripts/neet-question-pages-pick.cjs pool.json src/lib/neet-question-pages.json 500
// The last argument is how many pages to add (the next batch); without it nothing is added and
// only the sitemap is rewritten.
//
// Rules: questions in the NEET full mocks are left out (they stay behind the test); every
// figure question is in; text questions fill the batch, spread across chapters (most-asked
// chapters first) and newest years first, skipping those whose opening words are a generic
// template ("Given below are two statements", "Match List I ...") because the page's heading
// is the question's first line. Pages already published keep their slug: earlier picks are
// read back from the output file and kept, so a later batch only adds pages.
const fs = require('node:fs');
const path = require('node:path');

const SUBJECTS = ['Physics', 'Chemistry', 'Botany', 'Zoology'];
const STOP = new Set(
  'a an the of in on at to for from by with and or is are was were be been as that this these those which what when where who whom whose it its into than then there their them they his her he she we you your our can could would should will shall may might must do does did has have had not no if so such each any all one two three four given following shown below above correct statement statements'.split(
    ' ',
  ),
);
const GENERIC =
  /^(given below are|match (the )?(list|column|following)|choose the (correct|most)|read the following|consider the following|identify the (correct|incorrect)|select the (correct|incorrect)|which (one )?of the following (is|are) (correct|incorrect|true|false|not))/i;

const [poolFile, outFile, count] = process.argv.slice(2);
const BATCH = Number(count) || 0;
const pool = JSON.parse(fs.readFileSync(poolFile, 'utf8'))[0].results;
const mocks = new Set(
  JSON.parse(fs.readFileSync(path.join(path.dirname(outFile), 'neet-mocks.json'), 'utf8')).flatMap(
    (m) => m.ids,
  ),
);
const kept = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : [];
const keptIds = new Set(kept.map((p) => p.id));

/** The question's first line as plain words (no TeX, tags or numbering). */
function firstLine(stem) {
  return String(stem)
    .split('\n')[0]
    .replace(/<[^>]+>/g, ' ')
    .replace(/\$[^$]*\$/g, ' ')
    .replace(/\\\(.*?\\\)/g, ' ')
    .replace(/^\s*(?:Q\.?\s*)?\d{1,3}[.)]\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Opening words that say nothing about the topic, left out of slugs. */
const VAGUE = new Set(
  'consider identify select choose find pick mark statement statements incorrect correct true false regarding following match list column columns option options question answer best most least amongst among'.split(
    ' ',
  ),
);

/**
 * The page's slug: the question's topic words first, then the paper and a short id,
 * e.g. power-dissipated-circuit-figure-neet-2012-21b69d00. When the first line has
 * fewer than three topic words (a reaction drawn as a figure, "Identify the incorrect
 * statement"), the chapter's name leads.
 */
function slugFor(q) {
  const words = firstLine(q.stem)
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 1 && !STOP.has(w) && !VAGUE.has(w) && !/^\d+$/.test(w));
  const chapter = String(q.ch)
    .split('-')
    .filter((w) => !STOP.has(w) && w !== 'some');
  const lead = words.length >= 3 ? words.slice(0, 6) : [...chapter.slice(0, 4), ...words.slice(0, 3)];
  const out = [];
  for (const w of lead) {
    if (out.includes(w)) continue;
    if ([...out, w].join('-').length > 52) break;
    out.push(w);
  }
  return `${out.join('-')}-neet-${q.year}-${q.id.slice(0, 8)}`;
}

const usable = (q) => !mocks.has(q.id) && !keptIds.has(q.id);
const goodText = (q) => {
  const line = firstLine(q.stem);
  return line.length >= 30 && !GENERIC.test(line);
};

const picks = [];
// 1. Every figure question.
for (const q of pool) if (usable(q) && q.img && picks.length < BATCH) picks.push(q);
// 2. Text questions, round-robin over chapters per subject, most-asked chapters first.
const perSubject = Math.ceil((BATCH - picks.length) / SUBJECTS.length);
for (const subject of SUBJECTS) {
  const counts = {};
  for (const q of pool) if (q.subj === subject) counts[q.ch] = (counts[q.ch] || 0) + 1;
  const chapters = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  const queues = Object.fromEntries(
    chapters.map((c) => [
      c,
      pool
        .filter((q) => q.subj === subject && q.ch === c && !q.img && usable(q) && goodText(q))
        .sort((a, b) => b.year - a.year || a.id.localeCompare(b.id)),
    ]),
  );
  let added = 0;
  while (added < perSubject && picks.length < BATCH) {
    let progress = false;
    for (const c of chapters) {
      const next = queues[c].shift();
      if (!next) continue;
      picks.push(next);
      added++;
      progress = true;
      if (added >= perSubject || picks.length >= BATCH) break;
    }
    if (!progress) break;
  }
}

const out = [
  ...kept,
  ...picks.map((q) => ({ id: q.id, slug: slugFor(q), chapter: `${q.subj.toLowerCase()}/${q.ch}` })),
];
const slugs = out.map((p) => p.slug);
if (new Set(slugs).size !== slugs.length) throw new Error('Two pages share a slug.');
fs.writeFileSync(outFile, `${JSON.stringify(out, null, 1)}\n`);
console.log(`${kept.length} kept, ${picks.length} added, ${out.length} pages`);

// The pages' sitemap, listed in sitemap-index.xml: apps/site/public/sitemap-questions.xml.
// A figure question's page also lists its figures as image entries, so they can show in
// image search. Figure URLs are built as the server builds them (imageUrl in
// apps/api/src/lib/question-store.ts): a bare key is served from /files/.
const ORIGIN = 'https://www.kiwiteach.com';
const figureUrl = (key) =>
  /^https?:\/\//.test(key)
    ? key
    : key.startsWith('/')
      ? `${ORIGIN}${key}`
      : `${ORIGIN}/files/${key}`;
const figures = new Map(
  pool.map((q) => {
    let keys = [];
    try {
      keys = q.imgs ? JSON.parse(q.imgs) : [];
    } catch {
      keys = [];
    }
    return [q.id, Array.isArray(keys) ? keys.filter((k) => typeof k === 'string' && k) : []];
  }),
);
const xml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const today = new Date().toISOString().slice(0, 10);
const sitemap = path.join(__dirname, '../apps/site/public/sitemap-questions.xml');
const entry = (loc, keys = []) =>
  `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n${keys
    .map(
      (k) =>
        `    <image:image>\n      <image:loc>${xml(figureUrl(k))}</image:loc>\n    </image:image>\n`,
    )
    .join('')}  </url>`;
const missing = out.filter((p) => !figures.has(p.id)).length;
if (missing) throw new Error(`${missing} pages are not in the pool: export it again.`);
const urls = [
  entry(`${ORIGIN}/neet/questions`),
  ...out.map((p) => entry(`${ORIGIN}/neet/questions/${p.slug}`, figures.get(p.id))),
].join('\n');
const images = out.reduce((n, p) => n + figures.get(p.id).length, 0);
console.log(`sitemap: ${out.length + 1} pages, ${images} images`);
fs.writeFileSync(
  sitemap,
  `<?xml version="1.0" encoding="UTF-8"?>\n<!-- NEET question pages, written by the server: apps/api/src/lib/neet-question-pages.ts (made by scripts/neet-question-pages-pick.cjs) -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>\n`,
);
