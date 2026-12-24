/**
 * The IAT mock test pages: the series (/iiser/mock-test), a page per full mock
 * (/iiser/mock-test/<n>), the chapter-wise and subject tests
 * (/iiser/mock-test/chapter-wise) and the free printable book
 * (/iiser/mock-test/book). The tests themselves open in the site's test screen
 * (iatTestHref). Pages say the questions are KiwiTeach's own, in the IAT style.
 */
import { NEXT_IAT } from '@kiwiteach/shared/iat';
import {
  IAT_BOOK,
  IAT_CHAPTER_TESTS,
  IAT_FULL_MOCKS,
  IAT_PREVIEW_COUNT,
  IAT_SERIES_QUESTIONS,
  IAT_SUBJECT_TESTS,
  type IatTest,
  iatMinutes,
  iatPdfHref,
  iatTestHref,
} from './iat-tests';
import {
  crumbsFor,
  type Faq,
  faqHtml,
  IAT_SUBJECTS,
  ldFor,
  span,
  subjectChips,
  title,
} from './iiser-chapter-pages';
import { escapeHtml } from './pyq-page';
import {
  IISER_SUBJECTS,
  ORIGIN,
  pageShell,
  questionItem,
  type SubjectRow,
} from './pyq-subject-page';

const BASE = '/iiser/mock-test';
const UPDATED = '2026-12-24';
const MOCKS = IAT_FULL_MOCKS.length;
const total = IAT_SERIES_QUESTIONS.toLocaleString('en-IN');
const STYLE = '<style>.chap td.r,.chap th.r{text-align:right}.go{white-space:nowrap}</style>\n';

const HOW_MADE =
  'KiwiTeach wrote these questions, with the help of AI, in the style of the real IAT papers from 2017 to 2025. Each one was solved again separately and checked against the NCERT textbook before it was published. They are practice questions, not questions from a real IAT paper; the real papers are in the past papers section.';
const PATTERN =
  '60 questions (15 each in Biology, Chemistry, Mathematics and Physics) in 180 minutes, with +4 for a correct answer and −1 for a wrong one';
const FREE_FAQ: Faq = {
  q: 'Are the IAT mock tests free?',
  a: `Yes, all of them. The first ${IAT_PREVIEW_COUNT} questions of every test open without signing in. A free account opens the whole test, every explanation and the PDFs.`,
};

const levels = (t: IatTest) =>
  `${t.stats.easy} easy · ${t.stats.medium} medium · ${t.stats.hard} hard`;
const start = (t: IatTest, label = 'Start test') =>
  `<a class="go" href="${iatTestHref(t.slug)}">${label} →</a>`;
const mockPath = (n: number) => `${BASE}/${n}`;

function page(o: {
  path: string;
  /** The crumb after "Mock test"; none on the series page. */
  crumb?: string;
  title: string;
  description: string;
  faqs: Faq[];
  main: string;
  extra?: unknown[];
}): string {
  const url = `${ORIGIN}${o.path}`;
  const crumbs = crumbsFor([
    { name: 'Mock test', item: `${ORIGIN}${BASE}` },
    ...(o.crumb ? [{ name: o.crumb, item: url }] : []),
  ]);
  return pageShell({
    title: o.title,
    description: o.description,
    url,
    crumbs,
    ld: ldFor({
      url,
      title: o.title,
      description: o.description,
      crumbs,
      faqs: o.faqs,
      extra: o.extra,
    }),
    nav: IISER_SUBJECTS,
    main: `${STYLE}${o.main}`,
    updated: UPDATED,
  });
}

const practice = (name: string, url: string) => ({
  '@type': 'LearningResource',
  name,
  url,
  learningResourceType: 'Practice test',
  educationalLevel: 'IISER Aptitude Test',
  isAccessibleForFree: true,
  provider: { '@id': `${ORIGIN}/#organization` },
});

const mockTable = () =>
  `<table class="chap"><thead><tr><th>Mock test</th><th>Level</th><th>PDF</th><th class="r">Test</th></tr></thead><tbody>${IAT_FULL_MOCKS.map(
    (t, i) =>
      `<tr><td><a href="${mockPath(i + 1)}">${t.title}</a></td><td>${levels(t)}</td><td><a href="${iatPdfHref(t.slug)}">With answers</a></td><td class="r">${start(t)}</td></tr>`,
  ).join('')}</tbody></table>`;

/** /iiser/mock-test: the whole series and the real papers. */
export function iiserMockTestPage(opts: {
  papers: readonly { year: number; questions: number }[];
}): string {
  const papers = [...opts.papers].sort((a, b) => b.year - a.year);
  const years = papers.map((p) => p.year);
  const first = IAT_FULL_MOCKS[0] as IatTest;
  const faqs: Faq[] = [
    FREE_FAQ,
    {
      q: `Which exam year are these IAT mock tests for?`,
      a: `For IAT ${NEXT_IAT.year}, to be held on ${NEXT_IAT.examDate}. They follow the IAT 2026 pattern, the latest official one: ${PATTERN}. The IAT ${NEXT_IAT.year} brochure is not out yet, so check it for changes when it is published.`,
    },
    {
      q: 'Do the mock tests come with answers?',
      a: 'Yes. When you submit a test you see your score, the correct answer to every question and an explanation. Each full mock is also a PDF with the answer key and explanations at the end.',
    },
    {
      q: 'Is there a chapter-wise IAT mock test?',
      a: `Yes. There is a separate test for each of ${IAT_CHAPTER_TESTS.length} chapters, and ${IAT_SUBJECT_TESTS.length} subject tests of 15 questions. No question repeats between the full mocks, the subject tests and the chapter tests.`,
    },
    {
      q: 'Are these questions from real IAT papers?',
      a: `The ${MOCKS} mock tests are made of KiwiTeach's own questions in the IAT style. The real papers from ${span(years)} are listed separately on this page and can be taken as timed tests too.`,
    },
  ];
  const rows = papers
    .map(
      (p) =>
        `<tr><td><a href="/iiser/pyq/${p.year}">IAT ${p.year} paper</a></td><td class="r">${p.questions}</td><td>${IAT_SUBJECTS.map((s) => `<a href="/iiser/pyq/${p.year}/${s}">${title(s)}</a>`).join(' · ')}</td></tr>`,
    )
    .join('');
  const main = `<h1>Free IAT mock test series with answers</h1>
<p class="lead"><strong>${MOCKS} full IAT mock tests, ${IAT_CHAPTER_TESTS.length} chapter tests and ${IAT_SUBJECT_TESTS.length} subject tests</strong>, all free: ${total} questions with answers and explanations. Every full mock follows the latest IISER Aptitude Test pattern: 60 questions, 3 hours, +4 / −1.</p>
<a class="cta" href="${iatTestHref(first.slug)}">Start IAT mock test 1 →</a>
<h2>IAT full mock tests</h2>
<p>Take them online with a timer, or print the PDF with answers. The first ${IAT_PREVIEW_COUNT} questions open without signing in.</p>
${mockTable()}
<h2>IAT mock test chapter wise</h2>
<p>Finished a chapter? Test it on its own. Each chapter test has up to 25 new questions, easier ones first.</p>
<div class="row">${IAT_SUBJECTS.map((s) => `<a class="chip" href="${BASE}/chapter-wise#${s}">${title(s)}: ${IAT_CHAPTER_TESTS.filter((t) => t.subject === s).length} chapters</a>`).join('')}</div>
<p><a href="${BASE}/chapter-wise">All chapter-wise and subject tests →</a></p>
<h2>IAT mock test book (free PDF)</h2>
<p>All ${MOCKS} mock tests in one printable book, with the answer key and explanations: <a href="${BASE}/book">get the IAT mock test book →</a></p>
<h2>Real IAT papers as mock tests</h2>
<p>The real IISER Aptitude Test papers from ${span(years)}, with answers and explanations. Keep the newest two for the last weeks before the exam.</p>
<table class="chap"><thead><tr><th>Paper</th><th class="r">Questions</th><th>By subject</th></tr></thead><tbody>${rows}</tbody></table>
<h2>How to use the series</h2>
<ol>
<li><strong>While you finish the syllabus:</strong> take the chapter test after each chapter, starting with those the <a href="/iiser/chapter-weightage">chapter-wise weightage</a> puts first.</li>
<li><strong>When a subject is done:</strong> take its four subject tests, 15 questions in 45 minutes each.</li>
<li><strong>In the last three months:</strong> sit one full mock a week in a single three-hour go, then read the explanation of every question you got wrong or skipped.</li>
<li><strong>In the last weeks:</strong> move to the real papers above. The <a href="/iiser/exam-pattern">exam pattern</a> page has the marking and calculator rules.</li>
</ol>
<h2>Past questions by subject</h2>
${subjectChips(null)}
<h2>How these tests are made</h2>
<p>${HOW_MADE} Each mock takes its chapters in proportion to how often they come in the real papers.</p>
${faqHtml(faqs, 'Questions about IAT mock tests')}
`;
  return page({
    path: BASE,
    title: `Free IAT mock test series ${NEXT_IAT.year} with answers | KiwiTeach`,
    description: `Free IAT mock tests with answers: ${MOCKS} full mocks in the IAT 2026 pattern, ${IAT_CHAPTER_TESTS.length} chapter-wise tests, PDFs and ${papers.length} real papers.`,
    faqs,
    main,
    extra: [practice('Free IAT mock test series', `${ORIGIN}${BASE}`)],
  });
}

/** /iiser/mock-test/<n>: one full mock, with its open questions and their answers. */
export function iatMockPage(n: number, rows: readonly SubjectRow[]): string | null {
  const t = IAT_FULL_MOCKS[n - 1];
  if (!t || rows.length < t.ids.length) return null;
  const path = mockPath(n);
  const chapters = IAT_SUBJECTS.map((s) => {
    const names = rows
      .filter((r) => r.subject === s)
      .map((r) => JSON.parse(r.meta) as { chapter: string; chapter_slug: string });
    const unique = new Map(names.map((m) => [m.chapter_slug, m.chapter]));
    return `<tr><td>${title(s)}</td><td style="text-align:left">${[...unique.values()].sort().map(escapeHtml).join(', ')}</td></tr>`;
  }).join('');
  const list = rows
    .slice(0, IAT_PREVIEW_COUNT)
    .map((r, i) =>
      questionItem(r, {
        alt: `Figure for IAT mock test ${n}, question ${i + 1}`,
        explain: true,
        more: '',
        index: i + 1,
      }),
    )
    .join('');
  const pics = rows.filter((r) => r.images !== '[]' || r.options.includes('image_key')).length;
  const faqs: Faq[] = [
    {
      q: `How long is IAT mock test ${n}?`,
      a: `${iatMinutes(t)} minutes for ${t.ids.length} questions, 240 marks in all. The timer starts when you open the test.`,
    },
    {
      q: `Where are the answers to IAT mock test ${n}?`,
      a: `The first ${IAT_PREVIEW_COUNT} are on this page. The rest appear with explanations when you submit the test, and in the PDF, after a free sign-in.`,
    },
  ];
  const others = IAT_FULL_MOCKS.map((_, i) =>
    i + 1 === n
      ? `<span class="chip on">Mock ${i + 1}</span>`
      : `<a class="chip" href="${mockPath(i + 1)}">Mock ${i + 1}</a>`,
  ).join('');
  const main = `<h1>IAT mock test ${n} with answers</h1>
<p class="lead"><strong>A free full-length IAT mock test:</strong> ${PATTERN}. ${t.stats.easy} questions are easy, ${t.stats.medium} medium and ${t.stats.hard} hard, from ${t.stats.chapters} chapters; ${pics} use a figure or graph.</p>
<a class="cta" href="${iatTestHref(t.slug)}">Start IAT mock test ${n} →</a>
<p><a href="${iatPdfHref(t.slug)}">Get mock test ${n} as a PDF with answers →</a></p>
<h2>Chapters in this mock test</h2>
<table class="chap"><tbody>${chapters}</tbody></table>
<h2>IAT mock test ${n}: first ${IAT_PREVIEW_COUNT} questions with answers</h2>
<p>Planning to take this test? Start it before you read on: these are its opening questions, with their answers.</p>
<ol class="qs">${list}</ol>
<p><a class="cta" href="${iatTestHref(t.slug)}">Attend all ${t.ids.length} questions →</a></p>
<p class="label">All IAT mock tests</p>
<div class="row">${others}<a class="chip" href="${BASE}/chapter-wise">Chapter-wise tests</a><a class="chip" href="${BASE}/book">Mock test book</a></div>
<h2>How this test was made</h2>
<p>${HOW_MADE}</p>
${faqHtml(faqs, `About IAT mock test ${n}`)}
`;
  return page({
    path,
    crumb: `Mock test ${n}`,
    title: `IAT mock test ${n}: free, with answers and PDF | KiwiTeach`,
    description: `IAT mock test ${n}, free: 60 questions in the IAT 2026 pattern, 3 hours, +4 / −1. Take it online with a timer or get the PDF with answers.`,
    faqs,
    main,
    extra: [practice(`IAT mock test ${n}`, `${ORIGIN}${path}`)],
  });
}

/** /iiser/mock-test/chapter-wise: a test for every chapter, and the subject tests. */
export function iatChapterTestsPage(): string {
  const n = IAT_CHAPTER_TESTS.length;
  const faqs: Faq[] = [
    FREE_FAQ,
    {
      q: 'How many questions are in a chapter test?',
      a: 'Between 9 and 25, at three minutes a question as in the exam. Easier questions come first.',
    },
    {
      q: 'Should I take chapter tests or full mocks first?',
      a: 'Chapter tests while you are still learning, full mocks once most of the syllabus is done. The questions never repeat, so doing one does not spoil the other.',
    },
  ];
  const sections = IAT_SUBJECTS.map((s) => {
    const subjects = IAT_SUBJECT_TESTS.filter((t) => t.subject === s);
    const group = (cls: 11 | 12) => {
      const list = IAT_CHAPTER_TESTS.filter(
        (t) => t.subject === s && (cls === 11 ? t.stats.class11 > 0 : t.stats.class12 > 0),
      ).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
      return `<h3>Class ${cls}</h3>
<table class="chap"><thead><tr><th>Chapter</th><th>Questions</th><th>Time</th><th class="r">Test</th></tr></thead><tbody>${list
        .map(
          (t) =>
            `<tr><td>${escapeHtml(t.name ?? '')}</td><td>${t.ids.length}</td><td>${iatMinutes(t)} min</td><td class="r">${start(t, 'Start')}</td></tr>`,
        )
        .join('')}</tbody></table>`;
    };
    return `<h2 id="${s}">IAT ${title(s)} mock tests, chapter wise</h2>
<p>Whole-subject tests, 15 questions in 45 minutes:</p>
<div class="row">${subjects.map((t, i) => `<a class="chip" href="${iatTestHref(t.slug)}">${title(s)} test ${i + 1}</a>`).join('')}<a class="chip" href="/iiser/pyq/${s}">Past ${title(s)} questions</a></div>
${group(11)}
${group(12)}`;
  }).join('\n');
  const main = `<h1>IAT mock test chapter wise</h1>
<p class="lead"><strong>A free test for each of ${n} chapters</strong> in Biology, Chemistry, Mathematics and Physics, plus ${IAT_SUBJECT_TESTS.length} subject tests. Every question has its answer and explanation, and none is repeated in the <a href="${BASE}">full IAT mock tests</a>.</p>
<div class="row">${IAT_SUBJECTS.map((s) => `<a class="chip" href="#${s}">${title(s)}</a>`).join('')}<a class="chip" href="${BASE}">Full mock tests</a><a class="chip" href="/iiser/chapter-weightage">Chapter weightage</a></div>
${sections}
<h2>How these tests are made</h2>
<p>${HOW_MADE}</p>
${faqHtml(faqs, 'Questions about chapter-wise IAT tests')}
`;
  return page({
    path: `${BASE}/chapter-wise`,
    crumb: 'Chapter-wise tests',
    title: 'IAT mock test chapter wise: free, with answers | KiwiTeach',
    description: `Chapter-wise IAT mock tests, free: ${n} chapters in Biology, Chemistry, Maths and Physics, with answers and explanations, plus ${IAT_SUBJECT_TESTS.length} subject tests.`,
    faqs,
    main,
    extra: [practice('IAT mock tests, chapter wise', `${ORIGIN}${BASE}/chapter-wise`)],
  });
}

/** /iiser/mock-test/book: the full mocks as one free printable book. */
export function iatMockBookPage(pages: number): string {
  const faqs: Faq[] = [
    {
      q: 'Is the IAT mock test book free?',
      a: 'Yes. Sign in with a free account and download it. There is no printed copy to buy.',
    },
    {
      q: 'Does the PDF have answers?',
      a: 'Yes. Each mock test is followed by its answer key and an explanation for every question.',
    },
    {
      q: 'Can teachers use it in class?',
      a: 'Yes, you can print it and use it with your own students. Please do not sell it or put it on another website.',
    },
  ];
  const main = `<h1>IAT mock test book: free PDF with answers</h1>
<p class="lead"><strong>${MOCKS} full IAT mock tests in one printable book:</strong> ${MOCKS * 60} questions in the latest pattern, with an answer key and an explanation for every question. ${pages} pages, A4, free.</p>
<a class="cta" href="${iatPdfHref(IAT_BOOK)}">Get the book (PDF) →</a>
<h2>What is inside</h2>
<ul>
<li>${MOCKS} mock tests, each ${PATTERN}.</li>
<li>After each test, its answer key and the explanations, so you can mark it yourself.</li>
<li>Two columns with the figures drawn clearly, made to print in black and white.</li>
</ul>
<h2>One mock test at a time</h2>
<p>Want only one paper? Each mock test has its own PDF with answers, and an online version that marks itself.</p>
${mockTable()}
<h2>Which books should you study from?</h2>
<p>Start with the NCERT textbooks of Class 11 and 12: the official <a href="/iiser/syllabus">IAT syllabus</a> follows them. Then practise with the <a href="/iiser/pyq">real IAT papers</a>, which are also free to download here as PDFs. This book is for practice after that, not a replacement for either.</p>
<h2>How the questions were made</h2>
<p>${HOW_MADE}</p>
${faqHtml(faqs, 'Questions about the mock test book')}
`;
  return page({
    path: `${BASE}/book`,
    crumb: 'Mock test book',
    title: 'IAT mock test book: free PDF with answers | KiwiTeach',
    description: `Free IAT mock test book PDF: ${MOCKS} full mock tests, ${MOCKS * 60} questions in the IAT 2026 pattern, with answer keys and explanations. Print it or practise online.`,
    faqs,
    main,
    extra: [practice('IAT mock test book', `${ORIGIN}${BASE}/book`)],
  });
}
