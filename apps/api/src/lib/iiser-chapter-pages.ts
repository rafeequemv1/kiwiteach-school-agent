/**
 * IISER Aptitude Test pages built from our tagged copies of the IAT papers:
 * a hub per subject (/iiser/pyq/<subject>), a page per NCERT chapter
 * (/iiser/pyq/<subject>/<chapter>), the chapter-wise weightage of all four
 * subjects (/iiser/chapter-weightage) and the mock-test page
 * (/iiser/mock-test). Each question's chapter, subject and class come from
 * its meta (chapter, chapter_slug, chapter_subject, chapter_class).
 */
import type { ChapterYear } from './pyq-chapter-page';
import { escapeHtml } from './pyq-page';
import {
  IISER_SUBJECTS,
  ORIGIN,
  pageShell,
  questionItem,
  type SubjectRow,
} from './pyq-subject-page';

export const IAT_SUBJECTS = ['biology', 'chemistry', 'mathematics', 'physics'] as const;
export type IatSubject = (typeof IAT_SUBJECTS)[number];

type Faq = { q: string; a: string };

type IatChapter = {
  subject: IatSubject;
  slug: string;
  name: string;
  cls: number;
  total: number;
  byYear: Map<number, number>;
};

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const span = (years: readonly number[]) =>
  years.length ? `${Math.min(...years)}–${Math.max(...years)}` : '';

/** The chapters in the index, each with its total and per-year counts, most asked first. */
export function iatChapters(index: readonly ChapterYear[]): IatChapter[] {
  const by = new Map<string, IatChapter>();
  for (const r of index) {
    const subject = String(r.subject).toLowerCase() as IatSubject;
    if (!IAT_SUBJECTS.includes(subject)) continue;
    const key = `${subject}/${r.slug}`;
    const c = by.get(key) ?? {
      subject,
      slug: r.slug,
      name: r.name,
      cls: Number(r.class),
      total: 0,
      byYear: new Map<number, number>(),
    };
    c.total += Number(r.questions);
    c.byYear.set(r.year, (c.byYear.get(r.year) ?? 0) + Number(r.questions));
    by.set(key, c);
  }
  return [...by.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

const crumbsFor = (extra: { name: string; item: string }[]) => [
  { name: 'Home', item: `${ORIGIN}/` },
  { name: 'IISER', item: `${ORIGIN}/iiser` },
  ...extra,
];

function ldFor(o: {
  url: string;
  title: string;
  description: string;
  crumbs: { name: string; item: string }[];
  faqs?: Faq[];
  extra?: unknown[];
}): unknown[] {
  return [
    {
      '@type': 'WebPage',
      '@id': `${o.url}#webpage`,
      url: o.url,
      name: o.title,
      description: o.description,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: o.crumbs.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: c.item,
      })),
    },
    ...(o.faqs?.length
      ? [
          {
            '@type': 'FAQPage',
            mainEntity: o.faqs.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          },
        ]
      : []),
    ...(o.extra ?? []),
  ];
}

const faqHtml = (faqs: Faq[], heading: string) =>
  `<h2>${escapeHtml(heading)}</h2>\n${faqs
    .map(
      (f) =>
        `<h3 style="text-transform:none;letter-spacing:0;font-size:1rem;color:#18181b">${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`,
    )
    .join('\n')}`;

const subjectChips = (current: string | null) =>
  `<div class="row">${IAT_SUBJECTS.map((s) =>
    s === current
      ? `<span class="chip on">${title(s)}</span>`
      : `<a class="chip" href="/iiser/pyq/${s}">${title(s)}</a>`,
  ).join(
    '',
  )}<a class="chip" href="/iiser/chapter-weightage">Chapter weightage</a><a class="chip" href="/iiser/syllabus">Syllabus</a></div>`;

const papersNote = (years: readonly number[]) =>
  `Counted from our copies of the ${years.length} IAT papers (${years.join(', ')}; there was no IAT in 2020), each question tagged with the NCERT chapter it is drawn from.`;

/** /iiser/pyq/<subject>: the subject's chapters ranked by questions asked. */
export function iiserSubjectPage(opts: {
  subject: string;
  index: readonly ChapterYear[];
  years: readonly number[];
}): string | null {
  const subject = opts.subject as IatSubject;
  if (!IAT_SUBJECTS.includes(subject)) return null;
  const chapters = iatChapters(opts.index).filter((c) => c.subject === subject);
  if (chapters.length === 0) return null;
  const years = [...opts.years].sort((a, b) => a - b);
  const Subject = title(subject);
  const total = chapters.reduce((s, c) => s + c.total, 0);
  const c11 = chapters.filter((c) => c.cls === 11).reduce((s, c) => s + c.total, 0);
  const c12 = total - c11;
  const top5 = chapters.slice(0, 5);
  const share = pct(
    top5.reduce((s, c) => s + c.total, 0),
    total,
  );
  const url = `${ORIGIN}/iiser/pyq/${subject}`;
  const pageTitle = `IAT ${Subject} PYQ chapter-wise ${span(years)} | KiwiTeach`;
  const description = `${total} IISER IAT ${Subject} questions from ${span(years)}, sorted into ${chapters.length} NCERT chapters with answers. Most asked: ${top5
    .slice(0, 3)
    .map((c) => c.name)
    .join(', ')}.`;
  const crumbs = crumbsFor([
    { name: 'Past papers', item: `${ORIGIN}/iiser/pyq` },
    { name: Subject, item: url },
  ]);
  const faqs: Faq[] = [
    {
      q: `Which IAT ${Subject} chapters are asked most?`,
      a: `In the IAT papers from ${span(years)}: ${top5.map((c) => `${c.name} (${c.total})`).join(', ')}. The top 5 chapters carry ${share}% of the ${total} ${Subject} questions.`,
    },
    {
      q: `How many IAT ${Subject} questions are from Class 11 and Class 12?`,
      a: `Of the ${total} ${Subject} questions from ${span(years)}, ${c11} (${pct(c11, total)}%) came from Class 11 NCERT chapters and ${c12} (${pct(c12, total)}%) from Class 12.`,
    },
    {
      q: `Is there a chapter-wise IAT ${Subject} PYQ book?`,
      a: `This page is one, free: every ${Subject} question from the IAT papers, grouped by NCERT chapter with its answer. Open a chapter to see its questions; the first 10 also show the full explanation.`,
    },
  ];
  const rows = chapters
    .map(
      (c) =>
        `<tr><td><a href="/iiser/pyq/${subject}/${c.slug}">${escapeHtml(c.name)}</a></td><td>${c.cls}</td><td class="r">${c.byYear.size} of ${years.length}</td><td class="r">${c.total}</td></tr>`,
    )
    .join('');
  const main = `<h1>IAT ${escapeHtml(Subject)} previous year questions, chapter-wise</h1>
<p class="lead"><strong>${total} ${escapeHtml(Subject)} questions</strong> from every IISER Aptitude Test paper, ${span(years)}, sorted into ${chapters.length} NCERT chapters. The top 5 chapters carry ${share}% of them. Open a chapter for every question asked on it, with answers.</p>
<a class="cta" href="/iiser/pyq">Attend an IAT paper as a timed test →</a>
<p class="label">Subjects</p>
${subjectChips(subject)}
<h2>Chapters ranked by questions asked</h2>
<table class="chap"><thead><tr><th>Chapter</th><th>Class</th><th>Years asked</th><th>Questions</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Class 11 and Class 12</h2>
<p>Class 11 chapters gave <strong>${c11} questions (${pct(c11, total)}%)</strong> and Class 12 chapters <strong>${c12} (${pct(c12, total)}%)</strong>.</p>
${faqHtml(faqs, `Questions about IAT ${Subject} PYQs`)}
<p class="label">${escapeHtml(Subject)} by year</p>
<div class="row">${[...years]
    .reverse()
    .map((y) => `<a class="chip" href="/iiser/pyq/${y}/${subject}">IAT ${y}</a>`)
    .join('')}</div>
<p class="tag">${escapeHtml(papersNote(years))}</p>
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld: ldFor({
      url,
      title: pageTitle,
      description,
      crumbs,
      faqs,
      extra: [
        {
          '@type': 'ItemList',
          name: `IAT ${Subject} chapters by questions asked`,
          numberOfItems: chapters.length,
          itemListElement: chapters.map((c, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: c.name,
            url: `${ORIGIN}/iiser/pyq/${subject}/${c.slug}`,
          })),
        },
      ],
    }),
    nav: IISER_SUBJECTS,
    main,
  });
}

/** /iiser/pyq/<subject>/<chapter>: every IAT question on one NCERT chapter. */
export function iiserChapterPage(opts: {
  subject: string;
  slug: string;
  rows: readonly SubjectRow[];
  index: readonly ChapterYear[];
  years: readonly number[];
  explained: number;
}): string | null {
  const subject = opts.subject as IatSubject;
  const chapters = iatChapters(opts.index).filter((c) => c.subject === subject);
  const ch = chapters.find((c) => c.slug === opts.slug);
  if (!ch || opts.rows.length === 0) return null;
  const years = [...opts.years].sort((a, b) => b - a);
  const Subject = title(subject);
  const n = opts.rows.length;
  const url = `${ORIGIN}/iiser/pyq/${subject}/${ch.slug}`;
  const full = `${ch.name} IAT ${Subject} PYQ ${span(years)}`;
  const pageTitle = full.length <= 53 ? `${full} | KiwiTeach` : full;
  const description = `All ${n} IISER IAT questions on ${ch.name} (Class ${ch.cls} ${Subject}) from ${span(years)}, with answers, year by year. Explanations for the first ${opts.explained}.`;
  const crumbs = crumbsFor([
    { name: 'Past papers', item: `${ORIGIN}/iiser/pyq` },
    { name: Subject, item: `${ORIGIN}/iiser/pyq/${subject}` },
    { name: ch.name, item: url },
  ]);
  const max = Math.max(1, ...years.map((y) => ch.byYear.get(y) ?? 0));
  const bars = years
    .map((y) => {
      const c = ch.byYear.get(y) ?? 0;
      return `<tr><td><a href="/iiser/pyq/${y}/${subject}">${y}</a></td><td><span class="bar" style="width:${Math.round((c / max) * 100)}%"></span></td><td>${c}</td></tr>`;
    })
    .join('');
  const list = opts.rows
    .map((r, i) =>
      questionItem(r, {
        alt: `Figure for IAT ${r.year} question ${r.question_number}, ${ch.name}`,
        explain: i < opts.explained,
        more: 'Sign in to KiwiTeach to see the explanation for this question.',
        index: i + 1,
        source: `<a href="/iiser/pyq/${r.year}/${subject}#q${r.question_number}">IAT ${r.year}</a> · Question ${r.question_number}`,
      }),
    )
    .join('');
  const others = chapters
    .filter((c) => c.slug !== ch.slug)
    .map((c) => `<a class="chip" href="/iiser/pyq/${subject}/${c.slug}">${escapeHtml(c.name)}</a>`)
    .join('');
  const main = `<h1>${escapeHtml(ch.name)}: IAT previous year questions</h1>
<p class="lead"><strong>${n} IISER Aptitude Test questions</strong> on ${escapeHtml(ch.name)}, asked in ${ch.byYear.size} of the ${years.length} IAT papers from ${span(years)}. Class ${ch.cls} ${escapeHtml(Subject)}. Every question has its answer; the first ${opts.explained} have the full explanation.</p>
<a class="cta" href="/iiser/pyq">Attend a full IAT paper as a timed test →</a>
<h2>Questions per year</h2>
<table class="bars"><tbody>${bars}</tbody></table>
<h2>All ${n} questions, newest first</h2>
<ol class="qs">${list}</ol>
<p class="label">Other ${escapeHtml(Subject)} chapters</p>
<div class="row">${others}</div>
<p><a href="/iiser/pyq/${subject}">All ${escapeHtml(Subject)} chapters ranked →</a> · <a href="/iiser/chapter-weightage">IAT chapter-wise weightage →</a></p>
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld: ldFor({
      url,
      title: pageTitle,
      description,
      crumbs,
      extra: [
        {
          '@type': 'LearningResource',
          name: `${ch.name}: IISER IAT previous year questions`,
          url,
          learningResourceType: 'Practice questions',
          educationalLevel: 'IISER Aptitude Test',
          teaches: ch.name,
          provider: { '@id': `${ORIGIN}/#organization` },
        },
      ],
    }),
    nav: IISER_SUBJECTS,
    main,
  });
}

/** /iiser/chapter-weightage: questions per NCERT chapter in every IAT paper, all four subjects. */
export function iiserWeightagePage(opts: {
  index: readonly ChapterYear[];
  years: readonly number[];
}): string | null {
  const chapters = iatChapters(opts.index);
  if (chapters.length === 0) return null;
  const years = [...opts.years].sort((a, b) => a - b);
  const total = chapters.reduce((s, c) => s + c.total, 0);
  const url = `${ORIGIN}/iiser/chapter-weightage`;
  const pageTitle = `IAT chapter-wise weightage ${span(years)} | KiwiTeach`;
  const top = chapters.slice(0, 5);
  const description = `How many IISER IAT questions each NCERT chapter got, paper by paper, ${span(years)}: ${total} questions in four subjects. Most asked: ${top
    .slice(0, 3)
    .map((c) => c.name)
    .join(', ')}.`;
  const crumbs = crumbsFor([{ name: 'Chapter weightage', item: url }]);
  const bySubject = IAT_SUBJECTS.map((s) => {
    const list = chapters.filter((c) => c.subject === s);
    const n = list.reduce((x, c) => x + c.total, 0);
    const c11 = list.filter((c) => c.cls === 11).reduce((x, c) => x + c.total, 0);
    return { s, list, n, c11 };
  });
  const faqs: Faq[] = [
    {
      q: 'Which chapters carry the most weight in IAT?',
      a: `Across the IAT papers from ${span(years)}, the most asked chapters were ${top.map((c) => `${c.name} (${title(c.subject)}, ${c.total})`).join(', ')}.`,
    },
    {
      q: 'Does IAT ask more from Class 11 or Class 12?',
      a: `${bySubject.map((b) => `${title(b.s)}: ${pct(b.c11, b.n)}% Class 11`).join('; ')}. Overall ${pct(
        bySubject.reduce((x, b) => x + b.c11, 0),
        total,
      )}% of the ${total} questions came from Class 11 chapters.`,
    },
    {
      q: 'Does each subject have the same number of questions?',
      a: `Yes. Every IAT paper from ${span(years)} had 15 questions in each of Biology, Chemistry, Mathematics and Physics, 60 in all.`,
    },
  ];
  const tables = bySubject
    .map(
      (
        b,
      ) => `<h2 id="${b.s}">${title(b.s)} <span class="note">${b.n} questions · ${pct(b.c11, b.n)}% Class 11</span></h2>
<div class="scroll"><table class="chap"><thead><tr><th>Chapter</th><th>Class</th>${years.map((y) => `<th class="r">${String(y).slice(2)}</th>`).join('')}<th class="r">Total</th></tr></thead><tbody>${b.list
        .map(
          (c) =>
            `<tr><td><a href="/iiser/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a></td><td>${c.cls}</td>${years
              .map((y) => `<td class="r">${c.byYear.get(y) ?? '·'}</td>`)
              .join('')}<td class="r"><strong>${c.total}</strong></td></tr>`,
        )
        .join('')}</tbody></table></div>`,
    )
    .join('\n');
  const main = `<style>.scroll{overflow-x:auto}.chap td.r,.chap th.r{text-align:right}</style>
<h1>IAT chapter-wise weightage, ${span(years)}</h1>
<p class="lead">How many questions each NCERT chapter got in every IISER Aptitude Test paper from ${span(years)}: <strong>${total} questions</strong>, 15 a subject in each paper. The most asked chapters were ${top
    .slice(0, 3)
    .map(
      (c) => `<a href="/iiser/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a> (${c.total})`,
    )
    .join(', ')}.</p>
${subjectChips(null)}
${tables}
${faqHtml(faqs, 'Questions about IAT weightage')}
<p class="tag">${escapeHtml(papersNote(years))} Columns are the paper years (17 = 2017). The official syllabus is on the <a href="/iiser/syllabus">IAT syllabus</a> page.</p>
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld: ldFor({
      url,
      title: pageTitle,
      description,
      crumbs,
      faqs,
      extra: [
        {
          '@type': 'Dataset',
          name: `IISER IAT questions per NCERT chapter, ${span(years)}`,
          description,
          url,
          creator: { '@id': `${ORIGIN}/#organization` },
          temporalCoverage: `${years[0]}/${years[years.length - 1]}`,
          isAccessibleForFree: true,
        },
      ],
    }),
    nav: IISER_SUBJECTS,
    main,
  });
}

/** /iiser/mock-test: the real IAT papers as free full-length timed tests. */
export function iiserMockTestPage(opts: {
  papers: readonly { year: number; questions: number }[];
}): string {
  const papers = [...opts.papers].sort((a, b) => b.year - a.year);
  const years = papers.map((p) => p.year);
  const total = papers.reduce((s, p) => s + p.questions, 0);
  const url = `${ORIGIN}/iiser/mock-test`;
  const pageTitle = 'Free IAT mock tests: real IISER papers online | KiwiTeach';
  const description = `Free IISER IAT mock tests: ${papers.length} real IAT papers (${span(years)}), 60 questions and 3 hours each, +4 / −1 marking, with answers and explanations.`;
  const crumbs = crumbsFor([{ name: 'Mock test', item: url }]);
  const faqs: Faq[] = [
    {
      q: 'Are these IAT mock tests free?',
      a: `Yes. Each test is a real IAT paper. The first 10 questions open without signing in; sign in free with Google or an email code to attend the rest and see every explanation.`,
    },
    {
      q: 'Is the mock test in the real IAT pattern?',
      a: 'Yes: 60 questions, 15 each in Biology, Chemistry, Mathematics and Physics, 180 minutes, +4 for a correct answer, −1 for a wrong one, as in the IAT 2026 Information Brochure.',
    },
    {
      q: 'Can I practise one subject or chapter instead of a full paper?',
      a: 'Yes. Each paper has a page per subject, and the chapter-wise pages list every IAT question on one NCERT chapter with its answer.',
    },
  ];
  const rows = papers
    .map(
      (p) =>
        `<tr><td><a href="/iiser/pyq/${p.year}">IAT ${p.year} paper</a></td><td class="r">${p.questions}</td><td>${IAT_SUBJECTS.map((s) => `<a href="/iiser/pyq/${p.year}/${s}">${title(s)}</a>`).join(' · ')}</td></tr>`,
    )
    .join('');
  const main = `<style>.chap td.r,.chap th.r{text-align:right}</style>
<h1>Free IAT mock tests</h1>
<p class="lead"><strong>${papers.length} free full-length IAT mock tests</strong>, each a real IISER Aptitude Test paper from ${span(years)}: ${total} questions with answers and explanations. Attend one as a timed online test in the exam pattern: 60 questions, 3 hours, +4 / −1.</p>
<a class="cta" href="/iiser/pyq/${years[0] ?? ''}">Start the IAT ${years[0] ?? ''} mock test →</a>
<h2>Choose a paper</h2>
<table class="chap"><thead><tr><th>Mock test</th><th class="r">Questions</th><th>By subject</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Practise by subject and chapter</h2>
${subjectChips(null)}
<h2>How to use the mock tests</h2>
<ul>
<li>Sit a full paper in one go, timed, to practise the 3-hour pace.</li>
<li>After submitting, read the explanation of every question you got wrong or skipped.</li>
<li>Check the <a href="/iiser/chapter-weightage">chapter-wise weightage</a> and revise the chapters that carry the most questions.</li>
<li>Read the <a href="/iiser/exam-pattern">exam pattern</a> for the marking and the calculator rules.</li>
</ul>
${faqHtml(faqs, 'Questions about IAT mock tests')}
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld: ldFor({ url, title: pageTitle, description, crumbs, faqs }),
    nav: IISER_SUBJECTS,
    main,
  });
}
