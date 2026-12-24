/**
 * One page per NEET past-paper question (/neet/questions/<slug>), and the
 * question bank hub that lists them (/neet/questions). Each page has the
 * question as it was set (figure, lists, options), a "Check answer" reveal with
 * the answer and KiwiTeach's explanation, the NCERT section it comes from,
 * where and when it was asked, and similar questions from the same chapter.
 *
 * The pages are published in batches (the SEO plan's §5.4): the questions are
 * fixed in neet-question-pages.json, made by scripts/neet-question-pages-pick.cjs.
 * Questions used in the NEET full mocks are never given a page.
 */

import pages from './neet-question-pages.json';
import { escapeHtml, plainText } from './pyq-page';
import {
  chapterHref,
  chapterOf,
  NEET_SUBJECTS,
  ORIGIN,
  pageShell,
  questionItem,
  richText,
  SESSION_NAMES,
  type SubjectRow,
  subjectSlug,
} from './pyq-subject-page';
import { sourceCredit } from './source-credit';

/** `from` is the page's earlier slug, which now redirects here. */
export type QuestionPage = { id: string; slug: string; chapter: string; from?: string };

export const QUESTION_PAGES = pages as QuestionPage[];

const BY_SLUG = new Map(QUESTION_PAGES.map((p) => [p.slug, p]));
const BY_ID = new Map(QUESTION_PAGES.map((p) => [p.id, p]));

export function questionPageBySlug(slug: string): QuestionPage | undefined {
  return BY_SLUG.get(slug);
}

const BY_OLD_SLUG = new Map(QUESTION_PAGES.flatMap((p) => (p.from ? [[p.from, p] as const] : [])));

/** The page an earlier slug of a question page now lives at. */
export function questionPageByOldSlug(slug: string): QuestionPage | undefined {
  return BY_OLD_SLUG.get(slug);
}

/** Up to `n` other pages from the same chapter, nearest in the list first. */
export function similarPages(page: QuestionPage, n = 5): QuestionPage[] {
  const same = QUESTION_PAGES.filter((p) => p.chapter === page.chapter && p.id !== page.id);
  const at = QUESTION_PAGES.indexOf(page);
  return same
    .sort(
      (a, b) => Math.abs(QUESTION_PAGES.indexOf(a) - at) - Math.abs(QUESTION_PAGES.indexOf(b) - at),
    )
    .slice(0, n);
}

export type QuestionPageRow = SubjectRow & {
  id: string;
  difficulty: string | null;
  ncert_source: string | null;
  time_to_solve: number | null;
};

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '−': '⁻',
};

/** Powers and charges as superscripts: "10^17" → "10¹⁷", "K^+" → "K⁺", "30^°" → "30°". */
function superscripts(text: string): string {
  return text
    .replace(/\^\s*°/g, '°')
    .replace(/\^([0-9+\-−]+)/g, (_, p: string) =>
      [...p].map((ch) => SUPERSCRIPT[ch] ?? ch).join(''),
    );
}

/** The question's opening words as plain text: the page's heading, and what people search. */
export function questionHeading(stem: string, max = 120): string {
  // The first lines, until there is enough to name the question: a list or table that
  // follows ("Match List I with List II" ...) is not part of the heading.
  const lines = stem
    .replace(/^\s*(?:Q\.?\s*)?\d{1,3}[.)]\s+/, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  let opening = '';
  for (const line of lines) {
    opening = opening ? `${opening} ${line}` : line;
    // A line ending in a colon introduces what follows (a list, a table, statements).
    if (opening.length >= 40 || (line.endsWith(':') && opening.length >= 20)) break;
  }
  const text = superscripts(plainText(opening.replace(/<[^>]+>/g, ' ')))
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  // End at a sentence or question mark when one comes early enough, else at a word.
  const sentence = text.slice(0, max).search(/[?.:](\s|$)(?=[^?.:]*$)/);
  if (sentence >= 50) return text.slice(0, sentence + 1);
  const cut = text.slice(0, max).replace(/\s+\S*$/, '');
  return `${cut}…`;
}

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Short session names for titles. */
const SESSION_SHORT: Record<string, string> = {
  're-exam': 'Re-exam',
  'phase-2': 'Phase 2',
  'aipmt-mains': 'Mains',
  'aipmt-prelims': 'Prelims',
};

function webPage(url: string, name: string, description: string) {
  return {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': `${ORIGIN}/#website` },
  };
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

const BASE_CRUMBS = [
  { name: 'Home', item: `${ORIGIN}/` },
  { name: 'NEET', item: `${ORIGIN}/neet` },
  { name: 'Question bank', item: `${ORIGIN}/neet/questions` },
];

const PAGE_CSS = `<style>
.one .q::before{content:none}.one .q{border:0;padding:6px 0 0}
.meta{font-size:.9rem;color:#52525b;margin:0 0 14px}.meta a{color:#3f3f46}
.one .ans{background:none;padding:0}
.one .ans summary{list-style:none;display:inline-block;border-radius:999px;background:#18181b;color:#fff;padding:7px 18px;font-weight:600}
.one .ans summary::-webkit-details-marker{display:none}
.one .ans[open] summary{background:#52525b}
.one .ans .key,.one .ans .ex{background:#f8f8f9;padding:8px 12px;border-radius:8px}
.ans .key{font-weight:700;margin:10px 0 4px}
.ncert{background:#f8f8f9;border-left:3px solid #18181b;border-radius:6px;padding:10px 14px;margin:10px 0}
.sim{padding-left:20px}.sim li{margin:6px 0}
</style>`;

/** The whole page for one question, or null when the row is missing. */
export function questionPage(opts: {
  page: QuestionPage;
  row: QuestionPageRow | undefined;
  similar: { page: QuestionPage; row: QuestionPageRow }[];
}): string | null {
  const { page, row: r } = opts;
  if (!r) return null;
  const heading = questionHeading(r.stem);
  const url = `${ORIGIN}/neet/questions/${page.slug}`;
  const subject = page.chapter.split('/')[0] ?? '';
  const Subject = title(subject);
  const chapter = chapterOf(r);
  const chapterLink = chapterHref(r);
  const paperLink = `/neet/pyq/${r.year}/${subjectSlug(r)}#q${r.question_number}`;
  const session =
    r.session && r.session !== 'main' ? ` (${SESSION_NAMES[r.session] ?? title(r.session)})` : '';
  const difficulty = r.difficulty ? title(r.difficulty) : null;
  const seconds = r.time_to_solve ?? null;

  const short = heading.length > 62 ? `${heading.slice(0, 60).replace(/\s+\S*$/, '')}…` : heading;
  // The title keeps to about 65 characters: the stem, then the paper and question number,
  // which also tells apart two questions that start alike.
  const tag = ` | NEET ${r.year}${r.session && r.session !== 'main' ? ` ${SESSION_SHORT[r.session] ?? title(r.session)}` : ''} ${Subject} Q${r.question_number}`;
  const room = 66 - tag.length;
  const titleStem =
    heading.length > room ? `${heading.slice(0, room - 1).replace(/\s+\S*$/, '')}…` : heading;
  const pageTitle = `${titleStem}${tag}`;
  const lead = `NEET ${r.year}${session} ${Subject}${chapter ? `, ${chapter}` : ''}: `;
  const tail = ' Answer and step-by-step explanation.';
  const quoteRoom = 158 - lead.length - tail.length;
  const quote =
    heading.length > quoteRoom
      ? `${heading.slice(0, quoteRoom - 1).replace(/\s+\S*$/, '')}…`
      : heading;
  const description = `${lead}${quote}${tail}`;
  const crumbs = [...BASE_CRUMBS, { name: short, item: url }];

  const block = questionItem(r, {
    alt: `Figure for the NEET ${r.year} ${Subject} question: ${heading}`,
    explain: true,
    more: '',
  }).replace(
    /<details class="ans" open><summary>Answer: \((\d)\)<\/summary>/,
    '<details class="ans"><summary>Check answer</summary><p class="key">Answer: ($1)</p>',
  );

  const metaParts = [
    `Asked in <a href="${paperLink}">NEET ${r.year}${escapeHtml(session)}</a>, question ${r.question_number}`,
    escapeHtml(Subject),
    chapter
      ? chapterLink
        ? `<a href="${chapterLink}">${escapeHtml(chapter)}</a>`
        : escapeHtml(chapter)
      : null,
    r.topic ? escapeHtml(r.topic) : null,
    difficulty,
    seconds ? `about ${seconds} seconds` : null,
  ].filter(Boolean);

  const similar = opts.similar
    .map(
      (s) =>
        `<li><a href="/neet/questions/${s.page.slug}">${escapeHtml(questionHeading(s.row.stem, 110))}</a> <span class="meta">NEET ${s.row.year}</span></li>`,
    )
    .join('');

  const ld = [
    webPage(url, pageTitle, description),
    crumbLd(crumbs),
    {
      '@type': 'LearningResource',
      name: heading,
      url,
      learningResourceType: 'Practice question',
      educationalLevel: 'NEET entrance exam',
      ...(chapter ? { teaches: chapter } : {}),
      isBasedOn: `NEET ${r.year} question paper`,
      provider: { '@id': `${ORIGIN}/#organization` },
    },
  ];

  const main = `${PAGE_CSS}
<h1>${escapeHtml(heading)}</h1>
<p class="meta">${metaParts.join(' · ')}</p>
<ol class="qs one">${block}</ol>
${
  r.ncert_source
    ? `<h2>Where this is in NCERT</h2><p class="ncert">${richText(r.ncert_source)}</p>`
    : ''
}
${similar ? `<h2>Similar NEET questions${chapter ? ` on ${escapeHtml(chapter)}` : ''}</h2><ol class="sim">${similar}</ol>` : ''}
<h2>Practise more</h2>
<p>${chapterLink ? `<a href="${chapterLink}">Every NEET question on ${escapeHtml(chapter ?? '')} since 2012 →</a><br>` : ''}<a href="/neet/pyq/${r.year}/${subjectSlug(r)}">All ${escapeHtml(Subject)} questions of NEET ${r.year} →</a><br><a href="/neet/questions">NEET question bank →</a></p>
<p><a class="cta" href="/neet/pyq/${r.year}">Attend the NEET ${r.year} paper as a timed test →</a></p>
<p class="meta">The question is copied from the official NEET ${r.year} paper, with any figure redrawn. The answer was checked and the explanation written by KiwiTeach.</p>
${sourceCredit('neet', r.year)}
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

const SUBJECT_ORDER = ['physics', 'chemistry', 'botany', 'zoology'];

/** The question bank hub: every question page, by subject and chapter. */
export function questionHubPage(rows: QuestionPageRow[]): string {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const url = `${ORIGIN}/neet/questions`;
  const groups = new Map<string, { name: string; href: string | null; items: string[] }>();
  for (const p of QUESTION_PAGES) {
    const r = byId.get(p.id);
    if (!r) continue;
    const g = groups.get(p.chapter) ?? {
      name: chapterOf(r) ?? p.chapter,
      href: chapterHref(r),
      items: [],
    };
    g.items.push(
      `<li><a href="/neet/questions/${p.slug}">${escapeHtml(questionHeading(r.stem, 110))}</a> <span class="meta">NEET ${r.year}</span></li>`,
    );
    groups.set(p.chapter, g);
  }
  const count = [...groups.values()].reduce((n, g) => n + g.items.length, 0);
  const sections = SUBJECT_ORDER.map((s) => {
    const chapters = [...groups.entries()]
      .filter(([k]) => k.startsWith(`${s}/`))
      .sort((a, b) => a[1].name.localeCompare(b[1].name));
    if (chapters.length === 0) return '';
    const n = chapters.reduce((t, [, g]) => t + g.items.length, 0);
    return `<h2 id="${s}">${title(s)} <span class="note">${n} questions</span></h2>${chapters
      .map(
        ([, g]) =>
          `<h3>${g.href ? `<a href="${g.href}">${escapeHtml(g.name)}</a>` : escapeHtml(g.name)}</h3><ol class="sim">${g.items.join('')}</ol>`,
      )
      .join('')}`;
  }).join('');
  const pageTitle = 'NEET questions and answers with explanations | KiwiTeach';
  const description = `${count} NEET questions from the official 2012–2026 papers, each on its own page with the answer, a step-by-step explanation and the NCERT section it comes from. Sorted by subject and chapter.`;
  const crumbs = BASE_CRUMBS;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld: [webPage(url, pageTitle, description), crumbLd(crumbs)],
    nav: NEET_SUBJECTS,
    main: `${PAGE_CSS}
<h1>NEET questions and answers</h1>
<p class="lead">${count} questions from the official NEET papers (2012–2026), each with its answer, a step-by-step explanation and the NCERT section it comes from. Open one to try it, then check the answer. More questions are added in batches.</p>
<div class="row">${SUBJECT_ORDER.map((s) => `<a class="chip" href="#${s}">${title(s)}</a>`).join('')}</div>
<p><a class="cta" href="/neet/pyq">Attend whole NEET papers as timed tests →</a></p>
${sections}
`,
  });
}

/** For tests: the page of a question id. */
export function questionPageById(id: string): QuestionPage | undefined {
  return BY_ID.get(id);
}
