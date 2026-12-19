/**
 * NEET past-paper questions by chapter: one page per NCERT chapter
 * (/neet/pyq/physics/current-electricity) with every question asked on it
 * since 2012, how many each year and which topics come up most; and one hub
 * per subject (/neet/pyq/physics) ranking its chapters. Written in full by the
 * server, in the same shell as the subject pages (lib/pyq-subject-page.ts).
 */

import { mostRepeated, ncertSectionsTable, span } from './neet-ncert-sections';
import { questionPageById } from './neet-question-pages';
import { chapterTest, NEET_TESTS, testHref } from './neet-tests';
import { escapeHtml } from './pyq-page';
import {
  NEET_SUBJECTS,
  ORIGIN,
  pageShell,
  questionItem,
  SESSION_NAMES,
  type SubjectRow,
  subjectSlug,
} from './pyq-subject-page';

/** One chapter's questions in one year (pyq-public.ts chapterIndex). */
export type ChapterYear = {
  subject: string;
  slug: string;
  name: string;
  class: number | string;
  number: number | string;
  year: number;
  /** The paper within the year (main, re-exam, aipmt-mains, ...). */
  session?: string;
  questions: number;
};

/** Subjects with chapter pages; Biology's hub lists Botany and Zoology together. */
export const CHAPTER_SUBJECTS = ['physics', 'chemistry', 'botany', 'zoology'] as const;
export const HUB_SUBJECTS = [...CHAPTER_SUBJECTS, 'biology'] as const;

type Chapter = {
  subject: string;
  slug: string;
  name: string;
  cls: number;
  number: number;
  total: number;
  byYear: Map<number, number>;
};

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The site name after a title, when it still fits in a search result (about 65 characters). */
const shortTitle = (t: string) => (t.length <= 53 ? `${t} | KiwiTeach` : t);
/** A chapter page's title: chapter, subject (two subjects share Biomolecules and Thermodynamics) and years. */
const chapterTitle = (name: string, subject: string, years: string) => {
  const full = `${name} NEET ${subject} PYQ ${years} with answers`;
  return full.length <= 66 ? shortTitle(full) : `${name} NEET ${subject} PYQ ${years}`;
};
const hubCrumbs = (subject: string) => [
  { name: 'Home', item: `${ORIGIN}/` },
  { name: 'NEET', item: `${ORIGIN}/neet` },
  { name: 'Past papers', item: `${ORIGIN}/neet/pyq` },
  { name: title(subject), item: `${ORIGIN}/neet/pyq/${subject}` },
];

/** The chapters in the index, each with its total and per-year counts. */
export function chapterList(index: ChapterYear[]): Chapter[] {
  const by = new Map<string, Chapter>();
  for (const r of index) {
    const key = `${r.subject}/${r.slug}`;
    let c = by.get(key);
    if (!c) {
      c = {
        subject: r.subject.toLowerCase(),
        slug: r.slug,
        name: r.name,
        cls: Number(r.class),
        number: Number(r.number),
        total: 0,
        byYear: new Map(),
      };
      by.set(key, c);
    }
    c.total += Number(r.questions);
    c.byYear.set(r.year, (c.byYear.get(r.year) ?? 0) + Number(r.questions));
  }
  return [...by.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

function crumbLd(crumbs: { name: string; item: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.item,
    })),
  };
}

function webPage(url: string, name: string, description: string) {
  return {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': `${ORIGIN}/#website` },
    publisher: { '@id': `${ORIGIN}/#organization` },
  };
}

const perYear = (n: number, years: number) => (years ? n / years : 0);
const oneDecimal = (x: number) => (Math.round(x * 10) / 10).toString();

/**
 * A chapter's page, or null when no published question is in it.
 * `years` are the years with a NEET paper (for the count per year).
 */
export function chapterPage(opts: {
  subject: string;
  slug: string;
  rows: SubjectRow[];
  index: ChapterYear[];
  explained: number;
  years: readonly number[];
}): string | null {
  const { subject, slug, rows, explained } = opts;
  const test = chapterTest(subject, slug);
  const chapters = chapterList(opts.index);
  const ch = chapters.find((c) => c.subject === subject && c.slug === slug);
  if (!ch || rows.length === 0) return null;
  const years = [...opts.years].sort((a, b) => b - a);
  const y0 = years[years.length - 1] ?? 0;
  const y1 = years[0] ?? 0;
  const Subject = title(subject);
  const n = rows.length;
  const asked = new Set(rows.map((r) => r.year)).size;
  const avg = perYear(n, years.length);
  const url = `${ORIGIN}/neet/pyq/${subject}/${slug}`;

  const topicCount = new Map<string, number>();
  for (const r of rows) {
    const t = r.topic?.trim();
    if (t) topicCount.set(t, (topicCount.get(t) ?? 0) + 1);
  }
  const topics = [...topicCount].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top3 = topics
    .slice(0, 3)
    .map(([t]) => t)
    .join(', ');

  const pageTitle = chapterTitle(ch.name, Subject, `${y0}–${y1}`);
  const description =
    `All ${n} NEET questions on ${ch.name} (Class ${ch.cls} ${Subject}) from ${y0} to ${y1}, with answers` +
    `${top3 ? `. Most asked: ${top3}` : ''}. Year-wise count and explanations for the first ${explained}.`;
  const crumbs = [...hubCrumbs(subject), { name: ch.name, item: url }];
  const ld = [
    webPage(url, pageTitle, description),
    crumbLd(crumbs),
    {
      '@type': 'LearningResource',
      name: `${ch.name}: NEET previous year questions`,
      url,
      learningResourceType: 'Practice questions',
      educationalLevel: 'NEET entrance exam',
      teaches: ch.name,
      educationalAlignment: [
        {
          '@type': 'AlignmentObject',
          alignmentType: 'educationalSubject',
          targetName: Subject,
        },
        {
          '@type': 'AlignmentObject',
          alignmentType: 'educationalLevel',
          targetName: `Class ${ch.cls}`,
        },
      ],
      provider: { '@id': `${ORIGIN}/#organization` },
    },
  ];

  const max = Math.max(1, ...years.map((y) => ch.byYear.get(y) ?? 0));
  const bars = years
    .map((y) => {
      const c = ch.byYear.get(y) ?? 0;
      return `<tr><td><a href="/neet/pyq/${y}">${y}</a></td><td><span class="bar" style="width:${Math.round((c / max) * 100)}%"></span></td><td>${c}</td></tr>`;
    })
    .join('');

  const list = rows
    .map((r, i) => {
      const page = `/neet/pyq/${r.year}/${subjectSlug(r)}`;
      const session = rows.some((o) => o.year === r.year && o.session !== r.session)
        ? ` ${SESSION_NAMES[r.session] ?? title(r.session)}`
        : '';
      const own = questionPageById((r as SubjectRow & { id?: string }).id ?? '');
      return questionItem(r, {
        alt: `Figure for NEET ${r.year} question ${r.question_number}, ${ch.name}`,
        explain: i < explained,
        more: 'Sign in to KiwiTeach to see the explanation for this question.',
        index: i + 1,
        source: `<a href="${page}#q${r.question_number}">NEET ${r.year}${escapeHtml(session)}</a> · Question ${r.question_number}${own ? ` · <a href="/neet/questions/${own.slug}">Question page</a>` : ''}`,
      });
    })
    .join('');

  const siblings = chapters
    .filter((c) => c.subject === subject)
    .sort((a, b) => a.cls - b.cls || a.number - b.number);
  const chip = (c: Chapter) =>
    c.slug === slug
      ? `<span class="chip on">${escapeHtml(c.name)}</span>`
      : `<a class="chip" href="/neet/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a>`;

  const main = `<h1>${escapeHtml(ch.name)}: NEET previous year questions</h1>
<p class="lead"><strong>${n} NEET questions</strong> on ${escapeHtml(ch.name)} from ${y0} to ${y1}, asked in ${asked} of ${years.length} years: about ${oneDecimal(avg)} questions (${Math.round(avg * 4)} marks) a year. Class ${ch.cls} ${Subject}, NCERT chapter ${ch.number}. Every question has its answer; the first ${explained} have the full explanation.</p>
${
  test
    ? `<a class="cta" href="${testHref(test.slug)}">Take the ${escapeHtml(ch.name)} chapter test: ${test.ids.length} questions, ${test.ids.length} minutes →</a>
<p style="color:#71717a;font-size:.88rem">A timed test of this chapter's newest NEET questions, +4 / −1, with explanations after you submit. Or <a href="/neet/pyq">attend a full past paper</a>.</p>`
    : '<a class="cta" href="/neet/pyq">Attend NEET past papers as timed tests →</a>'
}
<h2>Questions per year</h2>
<table class="bars"><tbody>${bars}</tbody></table>
${
  topics.length > 1
    ? `<h2>Most asked topics</h2><table class="chap"><thead><tr><th>Topic</th><th>Questions</th></tr></thead><tbody>${topics
        .slice(0, 12)
        .map(([t, c]) => `<tr><td>${escapeHtml(t)}</td><td>${c}</td></tr>`)
        .join('')}</tbody></table>`
    : ''
}
${ncertSectionsTable(`${subject}/${slug}`, ch.name)}
<h2>All ${n} questions, newest first</h2>
<ol class="qs">${list}</ol>
<p class="label">Other ${escapeHtml(Subject)} chapters</p>
<div class="row">${siblings.map(chip).join('')}</div>
<p><a href="/neet/pyq/${subject}">All ${escapeHtml(Subject)} chapters ranked by questions asked →</a> · <a href="/neet/chapter-weightage#${subject}">NEET chapter-wise weightage →</a></p>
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

/** A subject's hub: its chapters ranked by questions asked; Biology lists Botany and Zoology. */
export function subjectHubPage(opts: {
  subject: string;
  index: ChapterYear[];
  years: readonly number[];
}): string | null {
  const { subject } = opts;
  const parts = subject === 'biology' ? ['botany', 'zoology'] : [subject];
  const all = chapterList(opts.index);
  const chapters = all.filter((c) => parts.includes(c.subject));
  if (chapters.length === 0) return null;
  const years = [...opts.years].sort((a, b) => b - a);
  const y0 = years[years.length - 1] ?? 0;
  const y1 = years[0] ?? 0;
  const Subject = title(subject);
  const url = `${ORIGIN}/neet/pyq/${subject}`;
  const total = chapters.reduce((s, c) => s + c.total, 0);
  const top5 = chapters.slice(0, 5);
  const share = Math.round((top5.reduce((s, c) => s + c.total, 0) / total) * 100);

  const pageTitle = `NEET ${Subject} PYQ chapter-wise ${y0}–${y1} | KiwiTeach`;
  const description = `${total} NEET ${Subject} questions from ${y0} to ${y1}, sorted into ${chapters.length} NCERT chapters and ranked by how often each is asked. Most asked: ${top5
    .slice(0, 3)
    .map((c) => c.name)
    .join(', ')}.`;
  const crumbs = hubCrumbs(subject);

  const table = (list: Chapter[]) =>
    `<table class="chap"><thead><tr><th>Chapter</th><th>Class</th><th>Years asked</th><th>Per year</th><th>Questions</th></tr></thead><tbody>${list
      .map(
        (c) =>
          `<tr><td><a href="/neet/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a></td><td>${c.cls}</td><td>${c.byYear.size} of ${years.length}</td><td>${oneDecimal(perYear(c.total, years.length))}</td><td>${c.total}</td></tr>`,
      )
      .join('')}</tbody></table>`;
  const tables =
    parts.length > 1
      ? parts
          .map((p) => `<h3>${title(p)}</h3>${table(chapters.filter((c) => c.subject === p))}`)
          .join('')
      : table(chapters);

  const yearSlug = subject === 'botany' || subject === 'zoology' ? 'biology' : subject;
  const class11 = chapters.filter((c) => c.cls === 11).reduce((s, c) => s + c.total, 0);
  const class12 = total - class11;
  const pct = (n: number) => Math.round((n / total) * 100);
  const recentYears = years.slice(0, 3);
  const recent = [...chapters]
    .map((c) => ({ c, n: recentYears.reduce((s, y) => s + (c.byYear.get(y) ?? 0), 0) }))
    .sort((a, b) => b.n - a.n || b.c.total - a.c.total)
    .slice(0, 5);
  const sections = mostRepeated(
    parts.map((p) => `${p}/`),
    5,
  );
  const tests = NEET_TESTS.filter((t) => t.kind === 'subject' && parts.includes(t.subject));
  const chapterTests = NEET_TESTS.filter(
    (t) => t.kind === 'chapter' && parts.includes(t.subject),
  ).length;
  const faqs = [
    {
      q: `Which NEET ${Subject} chapters are asked most?`,
      a: `From ${y0} to ${y1}, the most asked ${Subject} chapters were ${top5
        .map((c) => `${c.name} (${c.total})`)
        .join(', ')}. Together the top 5 carry ${share}% of the ${total} questions.`,
    },
    {
      q: `How many NEET ${Subject} questions come from Class 11 and Class 12?`,
      a: `Of the ${total} ${Subject} questions from ${y0} to ${y1}, ${class11} (${pct(class11)}%) came from Class 11 chapters and ${class12} (${pct(class12)}%) from Class 12 chapters, by the NCERT chapter each question is tagged to.`,
    },
    {
      q: `Where can I practise NEET ${Subject} previous year questions as a test?`,
      a: `${tests.length ? `There are ${tests.length} free ${Subject} subject tests of 45 questions in 45 minutes, and ${chapterTests} chapter tests` : `There are ${chapterTests} free chapter tests`}, all made of real NEET questions, on the KiwiTeach mock tests page. Every chapter page also links its own test.`,
    },
  ];
  const hubs = HUB_SUBJECTS.map((s) =>
    s === subject
      ? `<span class="chip on">${title(s)}</span>`
      : `<a class="chip" href="/neet/pyq/${s}">${title(s)}</a>`,
  ).join('');

  const main = `<h1>NEET ${escapeHtml(Subject)} previous year questions, chapter-wise</h1>
<p class="lead"><strong>${total} ${escapeHtml(Subject)} questions</strong> from every NEET paper, ${y0} to ${y1}, sorted into ${chapters.length} NCERT chapters. The top 5 chapters carry ${share}% of them. Open a chapter for every question asked on it, with answers.</p>
<a class="cta" href="/neet/pyq">Attend NEET past papers as timed tests →</a>
<p class="label">Subjects</p>
<div class="row">${hubs}</div>
<h2>Chapters ranked by questions asked</h2>
${tables}
<p><a href="/neet/chapter-weightage">Chapter-wise weightage of all four subjects, with trends →</a> · <a href="/neet/syllabus">NEET syllabus by unit →</a></p>
<h2>Class 11 and Class 12</h2>
<p>Class 11 chapters gave <strong>${class11} questions (${pct(class11)}%)</strong> and Class 12 chapters <strong>${class12} (${pct(class12)}%)</strong>, counted by each question's NCERT chapter.</p>
<h2>Asked most in the last three years</h2>
<p>Questions in ${recentYears.join(', ')}:</p>
<ol>${recent.map(({ c, n }) => `<li><a href="/neet/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a>: ${n} questions</li>`).join('')}</ol>
<h2>Most repeated NCERT sections</h2>
<p>The sections of the NCERT books asked in the most NEET years. <a href="/neet/most-repeated-topics">All subjects →</a></p>
<ol>${sections.map((x) => `<li>${escapeHtml(x.title)} (Class ${x.cls}, section ${escapeHtml(x.section)}): asked in ${x.years.length} years, ${escapeHtml(span(x.years))}</li>`).join('')}</ol>
<h2>Practise as a test</h2>
<p>${tests.length ? `${tests.map((t) => `<a href="${testHref(t.slug)}">${escapeHtml(t.title)}</a>`).join(' · ')}: 45 questions in 45 minutes each, with no question repeated between them. ` : ''}Each chapter page links a chapter test of its newest questions. <a href="/neet/mock-tests">All NEET mock tests →</a></p>
<h2>Questions about NEET ${escapeHtml(Subject)} PYQs</h2>
${faqs.map((f) => `<h3 style="text-transform:none;letter-spacing:0;font-size:1rem;color:#18181b">${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('\n')}
<p class="label">${escapeHtml(title(yearSlug))} by year</p>
<div class="row">${years.map((y) => `<a class="chip" href="/neet/pyq/${y}/${yearSlug}">${y}</a>`).join('')}</div>
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld: [
      webPage(url, pageTitle, description),
      crumbLd(crumbs),
      {
        '@type': 'ItemList',
        name: `NEET ${Subject} chapters by questions asked, ${y0}–${y1}`,
        numberOfItems: chapters.length,
        itemListElement: chapters.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.name,
          url: `${ORIGIN}/neet/pyq/${c.subject}/${c.slug}`,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
    nav: NEET_SUBJECTS,
    main,
  });
}
