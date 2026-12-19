/**
 * /neet/chapter-weightage: how many questions every NCERT chapter got in every
 * NEET paper since 2012, counted from our tagged past papers. A data page
 * meant to be cited: the method is stated, the tables sort, and each chapter
 * links to its own page (lib/pyq-chapter-page.ts).
 */
import { type ChapterYear, chapterList } from './pyq-chapter-page';
import { escapeHtml } from './pyq-page';
import { NEET_SUBJECTS, ORIGIN, pageShell } from './pyq-subject-page';

export type RemovedYear = { name: string; subject: string; year: number; questions: number };

const SUBJECTS = ['physics', 'chemistry', 'botany', 'zoology'] as const;
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
/** The years counted as "recent" and "early" for the trend. */
const RECENT = 3;
const EARLY = 5;

type Trend = 'Rising' | 'Falling' | 'Steady';

export function weightagePage(opts: {
  index: ChapterYear[];
  removed: RemovedYear[];
  /** The date the counts were taken, YYYY-MM-DD. */
  asOf: string;
}): string | null {
  const chapters = chapterList(opts.index);
  if (chapters.length === 0) return null;
  const papers = new Set(opts.index.map((r) => `${r.year}/${r.session ?? 'main'}`)).size;
  const years = [...new Set(opts.index.map((r) => r.year))].sort((a, b) => a - b);
  const y0 = years[0] ?? 0;
  const y1 = years[years.length - 1] ?? 0;
  const recent = new Set(years.slice(-RECENT));
  const early = new Set(years.slice(0, EARLY));
  const total = chapters.reduce((s, c) => s + c.total, 0);

  type Row = (typeof chapters)[number] & { perPaper: number; share: number; trend: Trend };
  const bySubject = new Map<string, Row[]>();
  for (const s of SUBJECTS) {
    const list = chapters.filter((c) => c.subject === s);
    const sum = (set: Set<number>, c?: (typeof list)[number]) =>
      (c ? [c] : list).reduce(
        (n, x) => n + [...x.byYear].filter(([y]) => set.has(y)).reduce((m, [, q]) => m + q, 0),
        0,
      );
    const recentAll = sum(recent);
    const earlyAll = sum(early);
    const subjectTotal = list.reduce((n, c) => n + c.total, 0);
    bySubject.set(
      s,
      list.map((c) => {
        const r = recentAll ? sum(recent, c) / recentAll : 0;
        const e = earlyAll ? sum(early, c) / earlyAll : 0;
        // A chapter's share of its subject now against its share in the first years.
        const trend: Trend =
          r - e >= 0.01 && r >= e * 1.4
            ? 'Rising'
            : e - r >= 0.01 && e >= r * 1.4
              ? 'Falling'
              : 'Steady';
        return { ...c, perPaper: c.total / papers, share: c.total / subjectTotal, trend };
      }),
    );
  }
  const all = [...bySubject.values()].flat().sort((a, b) => b.total - a.total);
  const top = all.slice(0, 10);
  const rising = all.filter((c) => c.trend === 'Rising').slice(0, 5);

  const removedBy = new Map<string, { subject: string; total: number; last: number }>();
  for (const r of opts.removed) {
    const k = `${r.subject}/${r.name}`;
    const e = removedBy.get(k) ?? { subject: r.subject, total: 0, last: 0 };
    e.total += Number(r.questions);
    e.last = Math.max(e.last, r.year);
    removedBy.set(k, e);
  }
  const removed = [...removedBy].sort((a, b) => b[1].total - a[1].total);
  const removedTotal = removed.reduce((n, [, e]) => n + e.total, 0);

  const url = `${ORIGIN}/neet/chapter-weightage`;
  const pageTitle = `NEET chapter-wise weightage ${y0}–${y1}: ${total.toLocaleString('en-IN')} questions counted | KiwiTeach`;
  const description = `How many questions every NCERT chapter got in ${papers} NEET papers, ${y0}–${y1}. Most asked: ${top
    .slice(0, 3)
    .map((c) => `${c.name} (${c.total})`)
    .join(', ')}. With trends and chapters removed from the syllabus.`;
  const crumbs = [
    { name: 'Home', item: `${ORIGIN}/` },
    { name: 'NEET', item: `${ORIGIN}/neet` },
    { name: 'Chapter weightage', item: url },
  ];
  const ld = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: pageTitle,
      description,
      inLanguage: 'en-IN',
      dateModified: opts.asOf,
      isPartOf: { '@id': `${ORIGIN}/#website` },
      publisher: { '@id': `${ORIGIN}/#organization` },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: c.item,
      })),
    },
    {
      '@type': 'Dataset',
      name: `NEET chapter-wise weightage ${y0}–${y1}`,
      description: `Questions per NCERT chapter in every NEET (and AIPMT) paper from ${y0} to ${y1}, counted by KiwiTeach from ${total} tagged past-paper questions.`,
      url,
      creator: { '@id': `${ORIGIN}/#organization` },
      dateModified: opts.asOf,
      temporalCoverage: `${y0}/${y1}`,
      isAccessibleForFree: true,
      variableMeasured: ['Questions per chapter', 'Years asked', 'Questions per paper', 'Trend'],
    },
  ];

  const link = (c: Row) => `<a href="/neet/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a>`;
  const table = (rows: Row[]) =>
    `<table class="chap sort"><thead><tr><th>Chapter</th><th data-n>Class</th><th data-n>Questions</th><th data-n>Per paper</th><th data-n>Share</th><th data-n>Years asked</th><th>Trend</th></tr></thead><tbody>${rows
      .map(
        (c) =>
          `<tr><td>${link(c)}</td><td>${c.cls}</td><td>${c.total}</td><td>${fmt(c.perPaper)}</td><td>${fmt(c.share * 100)}%</td><td>${c.byYear.size}</td><td>${c.trend}</td></tr>`,
      )
      .join('')}</tbody></table>`;

  const classSplit = (s: string) => {
    const list = bySubject.get(s) ?? [];
    const sum = list.reduce((n, c) => n + c.total, 0);
    const c11 = list.filter((c) => c.cls === 11).reduce((n, c) => n + c.total, 0);
    return sum ? Math.round((c11 / sum) * 100) : 0;
  };

  const sections = SUBJECTS.map((s) => {
    const rows = bySubject.get(s) ?? [];
    const sum = rows.reduce((n, c) => n + c.total, 0);
    const c11 = classSplit(s);
    return `<h2 id="${s}">${title(s)}</h2>
<p>${sum} questions in ${rows.length} chapters, about ${fmt(sum / papers)} a paper. Class 11 chapters: ${c11}%, Class 12: ${100 - c11}%. <a href="/neet/pyq/${s}">${title(s)} questions by chapter →</a></p>
${table(rows)}`;
  }).join('\n');

  const main = `<h1>NEET chapter-wise weightage, ${y0}–${y1}</h1>
<p class="lead">We counted every question of <strong>${papers} NEET papers</strong> (AIPMT in ${y0}) by NCERT chapter: <strong>${total.toLocaleString('en-IN')} questions</strong>. The most-asked chapters are ${top
    .slice(0, 3)
    .map((c) => `${escapeHtml(c.name)} (${c.total})`)
    .join(', ')}. Every chapter below links to all of its questions with answers.</p>
<p class="label">Jump to</p>
<div class="row">${SUBJECTS.map((s) => `<a class="chip" href="#${s}">${title(s)}</a>`).join('')}<a class="chip" href="#removed">Removed chapters</a><a class="chip" href="#method">How we counted</a><a class="chip" href="/neet/syllabus">NEET syllabus by unit</a><a class="chip" href="/neet/exam-pattern">Exam pattern</a></div>
<h2>Top 10 chapters overall</h2>
<table class="chap"><thead><tr><th>Chapter</th><th>Subject</th><th>Questions</th><th>Per paper</th></tr></thead><tbody>${top
    .map(
      (c) =>
        `<tr><td>${link(c)}</td><td>${title(c.subject)}</td><td>${c.total}</td><td>${fmt(c.perPaper)}</td></tr>`,
    )
    .join('')}</tbody></table>
${
  rising.length
    ? `<p>Rising in the last ${RECENT} years: ${rising.map((c) => link(c)).join(', ')}.</p>`
    : ''
}
${sections}
${
  removed.length
    ? `<h2 id="removed">Chapters removed from the syllabus</h2>
<p>${removedTotal} questions in these papers came from chapters that are no longer in the NEET syllabus. They are not counted in the tables above.</p>
<table class="chap"><thead><tr><th>Chapter</th><th>Subject</th><th>Questions</th><th>Last asked</th></tr></thead><tbody>${removed
        .map(
          ([k, e]) =>
            `<tr><td>${escapeHtml(k.slice(k.indexOf('/') + 1))}</td><td>${title(e.subject)}</td><td>${e.total}</td><td>${e.last}</td></tr>`,
        )
        .join('')}</tbody></table>`
    : ''
}
<h2 id="method">How we counted</h2>
<p>Every question of every NEET paper from ${y0} to ${y1}, including both papers of years that had two (AIPMT Preliminary and Mains in 2012, the main exam and re-exam in 2026), was tagged by KiwiTeach to one chapter of the current NCERT books. <strong>Questions</strong> is the count over all papers; <strong>per paper</strong> divides it by ${papers} papers (each question is worth 4 marks); <strong>share</strong> is the chapter's part of its subject. <strong>Trend</strong> compares a chapter's share of its subject in the last ${RECENT} years with its share in the first ${EARLY}: Rising or Falling when it changed by at least a point and by 40%. Questions from chapters later removed from the syllabus are listed separately.</p>
<p>Counts as of ${opts.asOf}. If you use these numbers, please cite and link this page: <em>KiwiTeach, NEET chapter-wise weightage ${y0}–${y1}, ${url}</em>.</p>
<p style="margin-top:24px"><a class="cta" href="/neet/pyq">Attend NEET past papers as timed tests →</a></p>
<script>
document.querySelectorAll('table.sort th').forEach(function (th, i) {
  th.style.cursor = 'pointer';
  th.title = 'Sort';
  th.addEventListener('click', function () {
    var body = th.closest('table').tBodies[0];
    var num = th.hasAttribute('data-n');
    var dir = th.dataset.dir === 'desc' ? 1 : -1;
    th.dataset.dir = dir === 1 ? 'asc' : 'desc';
    Array.from(body.rows)
      .sort(function (a, b) {
        var x = a.cells[i].textContent, y = b.cells[i].textContent;
        return num ? dir * (parseFloat(x) - parseFloat(y)) : -dir * x.localeCompare(y);
      })
      .forEach(function (r) { body.appendChild(r); });
  });
});
</script>
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld,
    nav: NEET_SUBJECTS,
    main,
  });
}
