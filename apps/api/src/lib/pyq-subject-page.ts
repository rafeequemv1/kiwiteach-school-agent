/**
 * One subject of one past paper as its own page (/neet/pyq/2024/physics,
 * /iiser/pyq/2023/mathematics): every question with its options, figure and
 * answer, the explanation for the first questions, and the chapters the
 * subject asked that year. A plain page written in full by the server, light
 * on phones; math is MathML from KaTeX, which browsers draw without fonts.
 */

import katex from 'katex';
import { creditForPath } from './source-credit';
import 'katex/contrib/mhchem';
import { FOUNDER_REFS, founderNodes } from '@kiwiteach/shared/founders';
import { escapeHtml, plainText } from './pyq-page';
import { answerIndex, imageKeys, imageUrl, storedOptions } from './question-store';

import { ctaBand, ctaBar, ctaCard, ctaFor, splitHero, withInlineCta } from './seo-cta';

export type SubjectRow = {
  stem: string;
  options: string;
  answer: string | null;
  explanation: string | null;
  subject: string;
  section: string | null;
  images: string;
  match_columns: string | null;
  meta: string;
  question_number: number;
  year: number;
  session: string;
  source_note: string | null;
  topic?: string | null;
};

type Meta = { chapter?: unknown; old_chapter?: unknown; old_chapter_removed?: unknown };

function metaOf(r: SubjectRow): Meta {
  try {
    return (JSON.parse(r.meta) as Meta | null) ?? {};
  } catch {
    return {};
  }
}

/** The question's chapter (meta.chapter), or its chapter that left the syllabus, named as such. */
export function chapterOf(r: SubjectRow): string | null {
  const m = metaOf(r);
  if (typeof m.chapter === 'string' && m.chapter) return m.chapter;
  if (typeof m.old_chapter === 'string' && m.old_chapter)
    return `${m.old_chapter} (${m.old_chapter_removed === true ? 'chapter removed from the syllabus' : 'topic removed from the syllabus'})`;
  return null;
}

export type SubjectExam = {
  /** The exam's name in text: "NEET", "IISER IAT". */
  name: string;
  /** Where its year pages live: "/neet/pyq". */
  path: string;
  /** Its hub, for the breadcrumb. */
  hub: { name: string; path: string };
  subjects: readonly string[];
};

export const NEET_SUBJECTS: SubjectExam = {
  name: 'NEET',
  path: '/neet/pyq',
  hub: { name: 'NEET', path: '/neet' },
  subjects: ['physics', 'chemistry', 'biology'],
};
export const IISER_SUBJECTS: SubjectExam = {
  name: 'IISER IAT',
  path: '/iiser/pyq',
  hub: { name: 'IISER', path: '/iiser' },
  subjects: ['biology', 'chemistry', 'mathematics', 'physics'],
};

export const ORIGIN = 'https://www.kiwiteach.com';

/**
 * When the question data and the pages built from it last changed. Bump it when
 * the papers, answers, explanations or page text change: it is shown on every
 * page and written as dateModified.
 */
export const CONTENT_UPDATED = '2026-12-19';

/** The site's own Organization and WebSite, as the pre-rendered pages describe them. */
const SITE_NODES = [
  {
    '@type': ['Organization', 'EducationalOrganization'],
    '@id': `${ORIGIN}/#organization`,
    name: 'KiwiTeach',
    legalName: 'KiwiTeach Learning',
    url: `${ORIGIN}/`,
    logo: { '@type': 'ImageObject', url: `${ORIGIN}/pwa-512.png`, width: 512, height: 512 },
    address: { '@type': 'PostalAddress', addressRegion: 'Kerala', addressCountry: 'IN' },
    sameAs: [
      'https://x.com/kiwiteach',
      'https://www.linkedin.com/company/kiwiteach',
      'https://www.instagram.com/kiwiteach',
      'https://github.com/kiwiteach',
    ],
    founder: FOUNDER_REFS,
  },
  ...founderNodes(),
  {
    '@type': 'WebSite',
    '@id': `${ORIGIN}/#website`,
    url: `${ORIGIN}/`,
    name: 'KiwiTeach',
    inLanguage: 'en-IN',
    publisher: { '@id': `${ORIGIN}/#organization` },
  },
];

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS_HI = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];
/** "19 December 2026" from "2026-12-19". */
export function longDate(iso: string, lang: 'en' | 'hi' = 'en'): string {
  const [y, m = 1, d] = iso.split('-').map(Number);
  return `${d} ${(lang === 'hi' ? MONTHS_HI : MONTHS_EN)[m - 1]} ${y}`;
}

/**
 * A meta description search results show whole: up to 160 characters, ending at a
 * full sentence when one fits, otherwise at a word. The page's own text keeps the rest.
 */
export function fitDescription(d: string, max = 160): string {
  const t = d.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  const stop = Math.max(
    head.lastIndexOf('. '),
    head.lastIndexOf('? '),
    head.endsWith('.') ? head.length - 1 : -1,
  );
  if (stop >= 70) return head.slice(0, stop + 1);
  return `${head.slice(0, max - 1).replace(/[\s,;:–-]+\S*$/, '')}…`;
}

const isWebPage = (n: unknown): n is Record<string, unknown> => {
  if (!n || typeof n !== 'object') return false;
  const t = (n as { '@type'?: unknown })['@type'];
  return Array.isArray(t)
    ? t.some((x) => String(x).endsWith('Page'))
    : typeof t === 'string' && t.endsWith('Page') && t !== 'FAQPage';
};
export const SESSION_NAMES: Record<string, string> = {
  main: 'Main exam',
  're-exam': 'Re-exam',
  'phase-2': 'Phase 2',
  'aipmt-mains': 'AIPMT Mains',
  'aipmt-prelims': 'AIPMT Preliminary',
};

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The page subject a row belongs to: Botany and Zoology are both Biology. */
export function subjectSlug(r: Pick<SubjectRow, 'section' | 'subject'>): string {
  const s = (r.section ?? r.subject ?? '').trim().toLowerCase();
  return s === 'botany' || s === 'zoology' ? 'biology' : s;
}

/** One math expression as MathML, or as plain text when KaTeX cannot read it. */
function math(tex: string, display: boolean): string {
  try {
    return katex.renderToString(tex, {
      output: 'mathml',
      displayMode: display,
      throwOnError: true,
      strict: false,
    });
  } catch {
    return escapeHtml(plainText(`$${tex}$`));
  }
}

/** Text with $…$ math, **bold** and line breaks, as safe HTML. */
export function richText(raw: string | null | undefined): string {
  if (!raw) return '';
  const out: string[] = [];
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
  let last = 0;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    out.push(prose(raw.slice(last, m.index)));
    out.push(m[1] !== undefined ? math(m[1], true) : math(m[2] ?? '', false));
    last = m.index + m[0].length;
  }
  out.push(prose(raw.slice(last)));
  return out.join('');
}

function prose(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

function img(key: string, alt: string): string {
  return `<img src="${escapeHtml(imageUrl(key))}" alt="${escapeHtml(alt)}" loading="lazy">`;
}

/** Where a question's chapter has its own page (NEET only): /neet/pyq/physics/current-electricity. */
export function chapterHref(r: Pick<SubjectRow, 'meta'>, base = '/neet/pyq'): string | null {
  const m = metaOf(r as SubjectRow) as Meta & { chapter_slug?: unknown; chapter_subject?: unknown };
  if (typeof m.chapter_slug !== 'string' || typeof m.chapter_subject !== 'string') return null;
  return `${base}/${m.chapter_subject.toLowerCase()}/${m.chapter_slug}`;
}

function question(r: SubjectRow, exam: SubjectExam, subject: string, explain: boolean): string {
  return questionItem(r, {
    alt: `Figure for ${exam.name} ${r.year} ${subject} question ${r.question_number}`,
    explain,
    more: 'Sign in and attend the paper to see the explanation for this question.',
    chapterLink: true,
    chapterBase: exam.path,
  });
}

/**
 * One question as a list item: stem, figure, lists, options, the answer and,
 * when `explain`, its explanation. `source` is a line naming where it was asked
 * (chapter pages); `chapterLink` links the chapter tag to its chapter page.
 */
export function questionItem(
  r: SubjectRow,
  o: {
    alt: string;
    explain: boolean;
    more: string;
    source?: string;
    chapterLink?: boolean;
    /** Where the exam's chapter pages live (/neet/pyq by default). */
    chapterBase?: string;
    /** The number shown, when not the paper's own (chapter pages number 1, 2, 3...). */
    index?: number;
  },
): string {
  const { alt, explain } = o;
  const n = o.index ?? r.question_number;
  const parts: string[] = [`<li class="q" id="q${n}" value="${n}">`];
  if (o.source) parts.push(`<p class="src">${o.source}</p>`);
  parts.push(`<div class="stem">${richText(r.stem)}</div>`);
  for (const key of imageKeys(r.images)) parts.push(`<p class="fig">${img(key, alt)}</p>`);
  try {
    const mc = JSON.parse(r.match_columns ?? 'null') as { a?: unknown; b?: unknown } | null;
    if (Array.isArray(mc?.a) && Array.isArray(mc?.b)) {
      const ca = mc.a as unknown[];
      const cb = mc.b as unknown[];
      const rows = Math.max(ca.length, cb.length);
      const cells = Array.from(
        { length: rows },
        (_, i) =>
          `<tr><td>${richText(String(ca[i] ?? ''))}</td><td>${richText(String(cb[i] ?? ''))}</td></tr>`,
      ).join('');
      parts.push(
        `<table class="mt"><thead><tr><th>List I</th><th>List II</th></tr></thead><tbody>${cells}</tbody></table>`,
      );
    }
  } catch {
    // Unreadable lists are left out; the stem still carries them.
  }
  const options = storedOptions(r.options);
  parts.push(
    `<ol class="opts">${options
      .map(
        (o, i) =>
          `<li><span class="ol">(${i + 1})</span> ${richText(o.text)}${o.image_key ? img(o.image_key, `Option ${i + 1}`) : ''}</li>`,
      )
      .join('')}</ol>`,
  );
  const a = answerIndex(r.answer);
  if (a !== null && options[a]) {
    parts.push(
      `<details class="ans"${explain ? ' open' : ''}><summary>Answer: (${a + 1})</summary>`,
    );
    if (explain && r.explanation) parts.push(`<div class="ex">${richText(r.explanation)}</div>`);
    else if (!explain) parts.push(`<p class="more">${escapeHtml(o.more)}</p>`);
    parts.push('</details>');
  }
  const chapter = chapterOf(r);
  const href = o.chapterLink ? chapterHref(r, o.chapterBase) : null;
  if (chapter)
    parts.push(
      `<p class="tag">${href ? `<a href="${href}">${escapeHtml(chapter)}</a>` : escapeHtml(chapter)}</p>`,
    );
  parts.push('</li>');
  return parts.join('');
}

/** Chapters a subject asked, most first; removed chapters named as removed. */
function chapters(rows: SubjectRow[]): [string, number][] {
  const count = new Map<string, number>();
  for (const r of rows) {
    const name = chapterOf(r);
    if (name) count.set(name, (count.get(name) ?? 0) + 1);
  }
  return [...count].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
}

/**
 * The whole page, or null when the paper has no questions in this subject.
 * `years` are the exam's years that have papers, for the links to other years.
 */
export function subjectPage(opts: {
  exam: SubjectExam;
  year: number;
  subject: string;
  rows: SubjectRow[];
  explained: number;
  years: readonly number[];
}): string | null {
  const { exam, year, subject, explained, years } = opts;
  const rows = opts.rows.filter((r) => subjectSlug(r) === subject);
  if (rows.length === 0) return null;
  const subjectsHere = exam.subjects.filter((s) => opts.rows.some((r) => subjectSlug(r) === s));
  const Subject = title(subject);
  const url = `${ORIGIN}${exam.path}/${year}/${subject}`;
  const yearUrl = `${ORIGIN}${exam.path}/${year}`;
  const ch = chapters(rows);
  const chapterLinks = new Map<string, string>();
  for (const r of rows) {
    const c = chapterOf(r);
    const h = chapterHref(r, exam.path);
    if (c && h) chapterLinks.set(c, h);
  }
  const sessions = [...new Set(rows.map((r) => r.session))];
  const paperWord = sessions.length > 1 ? `${sessions.length} papers` : 'paper';
  const top = ch
    .slice(0, 3)
    .map(([c]) => c.replace(/ \(.*\)$/, ''))
    .join(', ');
  const pageTitle = `${exam.name} ${year} ${Subject} questions with answer key | KiwiTeach`;
  const description =
    `All ${rows.length} ${Subject} questions of the ${exam.name} ${year} ${paperWord} with the answer key` +
    `${top ? `. Most asked: ${top}` : ''}. Explanations for the first ${explained}, and the full paper as a timed online test.`;

  const crumbs = [
    { name: 'Home', item: `${ORIGIN}/` },
    { name: exam.hub.name, item: `${ORIGIN}${exam.hub.path}` },
    { name: 'Past papers', item: `${ORIGIN}${exam.path}` },
    { name: String(year), item: yearUrl },
    { name: Subject, item: url },
  ];
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: pageTitle,
        description,
        inLanguage: 'en-IN',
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
        '@type': 'LearningResource',
        name: `${exam.name} ${year} ${Subject} questions`,
        url,
        learningResourceType: 'Practice questions',
        educationalLevel: `${exam.name} entrance exam`,
        about: Subject,
        provider: { '@id': `${ORIGIN}/#organization` },
      },
    ],
  };

  let explainedSoFar = 0;
  const body: string[] = [];
  for (const s of sessions) {
    const list = rows.filter((r) => r.session === s);
    if (sessions.length > 1) {
      const note = list[0]?.source_note
        ? ` <span class="note">${escapeHtml(list[0].source_note)}</span>`
        : '';
      body.push(
        `<h2>${escapeHtml(SESSION_NAMES[s] ?? title(s))} · ${list.length} questions${note}</h2>`,
      );
    }
    // Botany and Zoology keep their own headings inside the Biology page.
    const groups = new Map<string, SubjectRow[]>();
    for (const r of list) {
      const g = title((r.section ?? r.subject).toLowerCase());
      groups.set(g, [...(groups.get(g) ?? []), r]);
    }
    for (const [g, qs] of groups) {
      if (groups.size > 1) body.push(`<h3>${escapeHtml(g)}</h3>`);
      body.push(
        `<ol class="qs">${qs.map((r) => question(r, exam, Subject, explainedSoFar++ < explained)).join('')}</ol>`,
      );
    }
  }

  const otherYears = [...years].sort((a, b) => b - a);
  const link = (href: string, text: string, current = false) =>
    current ? `<span class="chip on">${text}</span>` : `<a class="chip" href="${href}">${text}</a>`;

  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld: ld['@graph'],
    nav: exam,
    main: `<h1>${escapeHtml(`${exam.name} ${year} ${Subject} questions with answer key`)}</h1>
<p class="lead">All ${rows.length} ${escapeHtml(Subject)} questions of the ${escapeHtml(exam.name)} ${year} ${paperWord}, with the answer to every question and the full explanation for the first ${explained}. Copied from the original paper, with figures redrawn and answers checked by KiwiTeach.</p>
<a class="cta" href="${exam.path}/${year}">Attend the full ${escapeHtml(exam.name)} ${year} paper as a timed test →</a>
<p class="label">${year} by subject</p>
<div class="row">${subjectsHere.map((s) => link(`${exam.path}/${year}/${s}`, title(s), s === subject)).join('')}${link(`${exam.path}/${year}`, 'Whole paper')}${exam.path === '/neet/pyq' ? link(`${exam.path}/${year}/analysis`, 'Paper analysis') : ''}</div>
<p class="label">${escapeHtml(Subject)} in other years</p>
<div class="row">${otherYears.map((y) => link(`${exam.path}/${y}/${subject}`, String(y), y === year)).join('')}</div>
${
  ch.length
    ? `<h2>Chapters asked in ${escapeHtml(Subject)}, ${year}</h2><table class="chap"><thead><tr><th>Chapter</th><th>Questions</th></tr></thead><tbody>${ch
        .map(
          ([c, n]) =>
            `<tr><td>${chapterLinks.get(c) ? `<a href="${chapterLinks.get(c)}">${escapeHtml(c)}</a>` : escapeHtml(c)}</td><td>${n}</td></tr>`,
        )
        .join('')}</tbody></table>`
    : ''
}
<h2>${escapeHtml(`${exam.name} ${year} ${Subject} questions`)}</h2>
${body.join('\n')}
<p style="margin-top:28px"><a class="cta" href="${exam.path}/${year}">Attend the ${escapeHtml(exam.name)} ${year} paper as a timed test →</a></p>
`,
  });
}

/** The site's crumbs, header and footer around a page's own content. */
export function pageShell(o: {
  title: string;
  description: string;
  url: string;
  crumbs: { name: string; item: string }[];
  /** schema.org nodes for the page (WebPage, BreadcrumbList, ...). */
  ld: unknown[];
  nav: Pick<SubjectExam, 'hub' | 'path'>;
  main: string;
  /** The page's language: Hindi pages (/hi/...) get Hindi navigation. English by default. */
  lang?: 'en' | 'hi';
  /** The page in each language, when it has a translation: written as hreflang links. */
  alternates?: { en: string; hi: string };
  /** When this page's content last changed (YYYY-MM-DD); CONTENT_UPDATED by default. */
  updated?: string;
}): string {
  const { crumbs } = o;
  const hi = o.lang === 'hi';
  const words = hi
    ? {
        pastPapers: 'पिछले प्रश्नपत्र',
        blog: 'ब्लॉग',
        pricing: 'मूल्य',
        privacy: 'गोपनीयता',
        terms: 'नियम',
        editorial: 'संपादकीय दिशानिर्देश',
        sitemap: 'साइटमैप',
        crumbs: 'ब्रेडक्रंब',
        signIn: 'साइन इन',
        getStarted: 'मुफ़्त शुरू करें',
        about:
          'NEET और IISER के असली पिछले प्रश्नपत्र, उत्तर और व्याख्या के साथ, मुफ़्त टाइम्ड टेस्ट के रूप में। शिक्षकों के लिए टेस्ट बनाने के टूल भी।',
        neetHub: 'NEET हब',
        iiserHub: 'IISER हब',
        syllabus: 'सिलेबस',
        weightage: 'अध्याय-वार वेटेज',
        cutoff: 'कटऑफ',
        mockTests: 'मॉक टेस्ट',
        institutes: 'सातों IISER',
        tools: 'मुफ़्त टूल',
      }
    : {
        pastPapers: 'Past papers',
        blog: 'Blog',
        pricing: 'Pricing',
        privacy: 'Privacy',
        terms: 'Terms',
        editorial: 'Editorial guidelines',
        sitemap: 'Sitemap',
        crumbs: 'Breadcrumb',
        signIn: 'Sign in',
        getStarted: 'Get started free',
        about:
          'Real NEET and IISER past papers with answers and explanations, as free timed tests, and test-building tools for teachers and schools.',
        neetHub: 'NEET hub',
        iiserHub: 'IISER hub',
        syllabus: 'Syllabus',
        weightage: 'Chapter weightage',
        cutoff: 'Cutoff',
        mockTests: 'Mock tests',
        institutes: 'The seven IISERs',
        tools: 'Free tools',
      };
  const alternates = o.alternates
    ? `\n<link rel="alternate" hreflang="en-IN" href="${o.alternates.en}">\n<link rel="alternate" hreflang="hi-IN" href="${o.alternates.hi}">\n<link rel="alternate" hreflang="x-default" href="${o.alternates.en}">`
    : '';
  const updated = o.updated ?? CONTENT_UPDATED;
  const metaDescription = fitDescription(o.description);
  const inLanguage = hi ? 'hi-IN' : 'en-IN';
  const graph = o.ld.map((n) =>
    isWebPage(n)
      ? {
          inLanguage,
          isPartOf: { '@id': `${ORIGIN}/#website` },
          publisher: { '@id': `${ORIGIN}/#organization` },
          ...n,
          dateModified: (n as { dateModified?: string }).dateModified ?? updated,
        }
      : n,
  );
  const ld = { '@context': 'https://schema.org', '@graph': [...graph, ...SITE_NODES] };
  const cta = ctaFor(new URL(o.url).pathname, hi ? 'hi' : 'en');
  const split = splitHero(o.main);
  const body = withInlineCta(split ? split.rest : o.main, ctaCard(cta));
  const brandMark =
    '<svg class="mark" viewBox="0 0 64 64" width="28" height="28" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#18181b"/><path d="M18 20h28v4H35v20h-6V24H18z" fill="#fff"/><circle cx="49" cy="15" r="6" fill="#4f46e5"/></svg>';
  const byline = hi
    ? `<p class="updated">अपडेट: <time datetime="${updated}">${longDate(updated, 'hi')}</time> · <a href="/about">KiwiTeach टीम</a> द्वारा, IISER पूर्व छात्रों द्वारा स्थापित · <a href="/editorial-guidelines">हम सामग्री कैसे जाँचते हैं</a></p>`
    : `<p class="updated">Updated <time datetime="${updated}">${longDate(updated)}</time> · By the <a href="/about">KiwiTeach team</a>, founded by IISER alumni · <a href="/editorial-guidelines">How we check our content</a></p>`;
  return `<!DOCTYPE html>
<html lang="${hi ? 'hi-IN' : 'en-IN'}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(o.title)}</title>
<meta name="description" content="${escapeHtml(metaDescription)}">
<link rel="canonical" href="${o.url}">${alternates}
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta property="og:site_name" content="KiwiTeach">
<meta property="og:title" content="${escapeHtml(o.title)}">
<meta property="og:description" content="${escapeHtml(metaDescription)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${o.url}">
<meta property="og:image" content="${ORIGIN}/og-default.png">
<meta property="og:locale" content="${hi ? 'hi_IN' : 'en_IN'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico">
<script defer data-site="6i4k3amu" data-domain="kiwiteach.com" src="https://piqo.app/piqo.js"></script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
*{box-sizing:border-box}
:root{--ink:#18181b;--ink2:#3f3f46;--mute:#71717a;--line:#e4e4e7;--soft:#f6f7fb;--brand:#4f46e5;--brand2:#4338ca;--navy:#102347}
html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:"Geist Variable",Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:#fff;line-height:1.65;padding-bottom:64px}
@media(min-width:760px){body{padding-bottom:0}}
a{color:var(--ink);text-underline-offset:3px;text-decoration-color:#c7c9d6}
a:hover{color:var(--brand2);text-decoration-color:currentColor}
.top{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.92);backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid var(--line)}
.top nav{max-width:1040px;margin:0 auto;padding:10px 20px;display:flex;gap:18px;align-items:center;font-size:.93rem}
.top nav a{text-decoration:none;color:var(--ink2);font-weight:500}.top nav a:hover{color:var(--ink)}
.top .brand{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:1.05rem;color:var(--ink);margin-right:auto;letter-spacing:-.01em}
.top .links{display:none;gap:18px}@media(min-width:760px){.top .links{display:flex}}
.top .signin{display:none}@media(min-width:520px){.top .signin{display:inline}}
.top .go{background:var(--ink);color:#fff !important;border-radius:999px;padding:8px 16px;font-weight:600;font-size:.88rem}
.top .go:hover{background:#000}
.hero{background:linear-gradient(135deg,#102347 0%,#14305f 52%,#1c3f78 100%);color:#e8ecf7;position:relative;overflow:hidden}
.hero::after{content:"";position:absolute;inset:auto -120px -160px auto;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle,rgba(99,102,241,.35),transparent 65%);pointer-events:none}
.hero .wrap{position:relative;z-index:1;padding-top:22px;padding-bottom:34px}
.hero .crumbs{margin:0 0 14px;color:#aab6d3}.hero .crumbs a{color:#d6ddef;text-decoration-color:rgba(214,221,239,.4)}
.hero h1{color:#fff;margin:0 0 12px}
.hero .lead{color:#d6ddef;font-size:1.08rem;max-width:720px}.hero .lead strong{color:#fff}.hero .lead a{color:#fff}
.hero p{color:#d6ddef}
.hero .cta{background:#fff;color:var(--navy)}.hero .cta:hover{background:#eef0ff;color:var(--navy)}
.hero.plain{background:none;color:var(--ink);border-bottom:1px solid var(--line)}.hero.plain::after{display:none}.hero.plain .wrap{padding-bottom:22px}
.hero.plain .crumbs{color:var(--mute)}.hero.plain .crumbs a{color:#52525b;text-decoration-color:#c7c9d6}.hero.plain h1{color:var(--ink)}
.hero.plain .lead,.hero.plain p{color:var(--ink2)}.hero.plain .lead strong,.hero.plain .lead a{color:var(--ink)}
.hero.plain .cta{background:var(--ink);color:#fff}.hero.plain .cta:hover{background:#000;color:#fff}
.wrap{max-width:860px;margin:0 auto;padding:14px 20px}
.crumbs{font-size:.85rem;color:var(--mute);margin:18px 0 0}.crumbs a{color:#52525b}
h1{font-size:clamp(1.75rem,4.6vw,2.6rem);line-height:1.13;letter-spacing:-.025em;margin:10px 0 10px;font-weight:700}
.lead{color:var(--ink2);font-size:1.05rem;margin:0 0 18px}
.cta{display:inline-flex;gap:8px;align-items:center;border-radius:999px;background:var(--ink);color:#fff;padding:11px 22px;text-decoration:none;font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.08);transition:transform .15s,background .15s}
.cta:hover{color:#fff;background:#000;transform:translateY(-1px)}
.row{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.chip{display:inline-block;border:1px solid #d9dbe5;border-radius:999px;padding:5px 13px;font-size:.88rem;text-decoration:none;color:#27272a;background:#fff;transition:border-color .15s,background .15s}
.chip:hover{border-color:var(--brand);background:#f5f5ff;color:var(--brand2)}
.chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.label{font-size:.76rem;text-transform:uppercase;letter-spacing:.09em;color:var(--mute);margin:18px 0 4px;font-weight:600}
table{border-collapse:collapse;width:100%;font-size:.93rem}
.chap{border:1px solid var(--line);border-radius:12px;border-collapse:separate;border-spacing:0;overflow:hidden}
.chap td,.chap th{border-bottom:1px solid #eef0f3;padding:8px 12px;text-align:left}.chap tr:last-child td{border-bottom:0}
.chap th{background:var(--soft);font-size:.8rem;text-transform:uppercase;letter-spacing:.05em;color:#52525b;font-weight:600}
.chap tbody tr:hover td{background:#fafaff}
.chap td:last-child,.chap th:last-child{text-align:right}
h2{font-size:1.32rem;letter-spacing:-.01em;margin:40px 0 8px;padding-top:0;border-top:0;position:relative}
h2::before{content:"";display:block;width:32px;height:3px;border-radius:2px;background:var(--brand);margin-bottom:12px}
h2 .note{display:block;font-size:.85rem;font-weight:400;color:var(--mute)}
h3{font-size:.82rem;text-transform:uppercase;letter-spacing:.1em;color:#52525b;margin:26px 0 6px}
.box{background:var(--soft) !important;border:1px solid #e7e9f3;border-radius:14px !important;padding:6px 18px !important}
.qs{list-style:none;padding:0;margin:0}
.q{border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:12px 0;background:#fff}
.q::before{content:attr(value) ".";font-weight:700;margin-right:6px;float:left;color:var(--brand2)}
.stem{overflow-x:auto}
.fig{text-align:center;margin:10px 0}.fig img{max-width:100%;max-height:300px}
.opts{list-style:none;padding:0;margin:10px 0 0;display:grid;gap:6px}
.opts li{border:1px solid #eef0f3;border-radius:10px;padding:6px 10px}
.opts img{max-width:220px;max-height:130px;vertical-align:middle;display:block;margin:4px 0}
.ol{color:var(--mute);margin-right:4px;font-weight:600}
.mt{margin:10px 0}.mt td,.mt th{border:1px solid #d4d4d8;padding:5px 8px;vertical-align:top;text-align:left}.mt th{background:#f4f4f5}
.ans{margin-top:12px;background:#f5f6fe;border:1px solid #e3e5fb;border-radius:10px;padding:9px 14px}
.ans summary{cursor:pointer;font-weight:600;color:var(--brand2)}
.ex{margin-top:6px;color:var(--ink2);font-size:.96rem}
.more{margin:6px 0 0;color:var(--mute);font-size:.9rem}
.tag{margin:10px 0 0;font-size:.8rem;color:var(--mute)}
math{font-size:1.06em}
.src{margin:0 0 4px;font-size:.8rem;color:var(--mute)}.src a{color:#52525b}
.bars td{padding:4px 6px;border-bottom:1px solid #f0f0f2}.bars td:first-child{width:56px;color:#52525b}.bars td:last-child{width:40px;text-align:right}
.bar{display:block;height:10px;border-radius:5px;background:linear-gradient(90deg,#4f46e5,#6366f1);min-width:2px}
.updated{margin:36px 0 0;font-size:.85rem;color:var(--mute)}.updated a{color:#52525b}
.chap a{text-decoration:none;font-weight:500}.chap a:hover{text-decoration:underline}
.kt-cta{margin:34px 0;border:1px solid #dfe2f7;border-radius:18px;background:linear-gradient(135deg,#f7f7ff 0%,#eef1ff 100%);padding:22px;display:grid;gap:18px}
@media(min-width:720px){.kt-cta{grid-template-columns:1fr auto;align-items:center;padding:26px 28px}}
.kt-cta p{margin:0}.kt-cta-eyebrow{font-size:.74rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--brand)}
.kt-cta-title{font-size:1.25rem;font-weight:700;letter-spacing:-.01em;margin:4px 0 6px !important;color:var(--ink)}
.kt-cta-text{color:var(--ink2);font-size:.96rem}
.kt-cta-points{list-style:none;padding:0;margin:12px 0 0;display:flex;flex-wrap:wrap;gap:6px 16px;font-size:.87rem;color:#3730a3}
.kt-cta-points li{display:inline-flex;align-items:center;gap:5px}
.kt-cta-actions{display:flex;flex-wrap:wrap;gap:10px}
@media(min-width:720px){.kt-cta .kt-cta-actions{flex-direction:column;align-items:stretch;min-width:210px}}
.kt-btn{display:inline-flex;justify-content:center;align-items:center;border-radius:999px;padding:11px 20px;font-weight:600;font-size:.95rem;text-decoration:none;white-space:nowrap;transition:transform .15s,background .15s}
.kt-btn:hover{transform:translateY(-1px)}
.kt-btn-primary{background:var(--ink);color:#fff}.kt-btn-primary:hover{background:#000;color:#fff}
.kt-btn-ghost{background:#fff;color:var(--ink);border:1px solid #d6d8e6}.kt-btn-ghost:hover{border-color:var(--brand);color:var(--brand2)}
.kt-band{background:linear-gradient(135deg,#102347 0%,#14305f 52%,#1c3f78 100%);color:#d6ddef;margin-top:48px}
.kt-band-in{max-width:860px;margin:0 auto;padding:34px 20px;display:grid;gap:18px}
@media(min-width:720px){.kt-band-in{grid-template-columns:1fr auto;align-items:center}}
.kt-band p{margin:0}.kt-band-title{color:#fff;font-size:1.35rem;font-weight:700;letter-spacing:-.01em;margin-bottom:6px !important}
.kt-band.plain{background:var(--soft);color:var(--ink2);border-top:1px solid var(--line)}.kt-band.plain .kt-band-title{color:var(--ink)}
.kt-band.plain .kt-btn-light{background:var(--ink);color:#fff}.kt-band.plain .kt-btn-light:hover{background:#000;color:#fff}
.kt-band.plain .kt-btn-outline{border-color:#d6d8e6;color:var(--ink);background:#fff}.kt-band.plain .kt-btn-outline:hover{border-color:var(--brand);color:var(--brand2)}
.kt-btn-light{background:#fff;color:var(--navy)}.kt-btn-light:hover{background:#eef0ff;color:var(--navy)}
.kt-btn-outline{border:1px solid rgba(214,221,239,.5);color:#fff}.kt-btn-outline:hover{border-color:#fff;color:#fff}
.kt-bar{position:fixed;left:10px;right:10px;bottom:10px;z-index:30;display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--ink);color:#fff;border-radius:14px;padding:9px 9px 9px 14px;font-size:.86rem;box-shadow:0 8px 24px rgba(16,35,71,.28)}
.kt-bar a{background:#fff;color:var(--ink);border-radius:999px;padding:7px 14px;font-weight:700;text-decoration:none;white-space:nowrap}
@media(min-width:760px){.kt-bar{display:none}}
.source{margin:20px 0 0;font-size:.8rem;color:#71717a}.source a{color:inherit}
footer.site{background:#0b1220;color:#9aa3b8;font-size:.9rem;margin-top:0}
footer.site .in{max-width:1040px;margin:0 auto;padding:40px 20px 28px;display:grid;gap:26px;grid-template-columns:1fr 1fr}
@media(min-width:760px){footer.site .in{grid-template-columns:1.4fr 1fr 1fr 1fr}}
footer.site .about{grid-column:1/-1}@media(min-width:760px){footer.site .about{grid-column:auto}}
footer.site p{margin:0 0 8px}footer.site h4{color:#fff;font-size:.8rem;letter-spacing:.09em;text-transform:uppercase;margin:0 0 10px}
footer.site ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}
footer.site a{color:#c9d0e0;text-decoration:none}footer.site a:hover{color:#fff}
footer.site .brand{display:inline-flex;align-items:center;gap:8px;color:#fff;font-weight:700;font-size:1.05rem;margin-bottom:8px}
footer.site .brand .mark rect{fill:#fff}footer.site .brand .mark path{fill:#18181b}
footer.site .legal{border-top:1px solid #1e2738;max-width:1040px;margin:0 auto;padding:16px 20px 22px;display:flex;flex-wrap:wrap;gap:8px 18px;font-size:.84rem}
</style>
${split?.style ?? ''}
</head>
<body>
<header class="top"><nav aria-label="Primary navigation">
<a class="brand" href="/">${brandMark}KiwiTeach</a>
<span class="links"><a href="${o.nav.hub.path}">${escapeHtml(o.nav.hub.name)}</a>
<a href="${o.nav.path}">${words.pastPapers}</a>
<a href="/blog">${words.blog}</a>
<a href="/pricing">${words.pricing}</a></span>
<a class="signin" href="/login">${words.signIn}</a>
<a class="go" href="/signup" data-cta="${cta.kind}-header">${words.getStarted}</a>
</nav></header>
<section class="hero plain"><div class="wrap">
<nav class="crumbs" aria-label="${words.crumbs}">${crumbs
    .map((c, i) =>
      i === crumbs.length - 1
        ? escapeHtml(c.name)
        : `<a href="${c.item}">${escapeHtml(c.name)}</a>`,
    )
    .join(' › ')}</nav>
${split ? split.hero : ''}
</div></section>
<main class="wrap">
${body}
${creditForPath(new URL(o.url).pathname)}
${byline}
</main>
${ctaBand(cta, true)}
<footer class="site"><div class="in">
<div class="about"><a class="brand" href="/">${brandMark}KiwiTeach</a><p>${words.about}</p></div>
<div><h4>NEET</h4><ul><li><a href="/neet">${words.neetHub}</a></li><li><a href="/neet/pyq">${words.pastPapers}</a></li><li><a href="/neet/syllabus">${words.syllabus}</a></li><li><a href="/neet/chapter-weightage">${words.weightage}</a></li><li><a href="/neet/cutoff">${words.cutoff}</a></li></ul></div>
<div><h4>IISER</h4><ul><li><a href="/iiser">${words.iiserHub}</a></li><li><a href="/iiser/pyq">${words.pastPapers}</a></li><li><a href="/iiser/mock-test">${words.mockTests}</a></li><li><a href="/iiser/cutoff">${words.cutoff}</a></li><li><a href="/iiser/institutes">${words.institutes}</a></li></ul></div>
<div><h4>KiwiTeach</h4><ul><li><a href="/pricing">${words.pricing}</a></li><li><a href="/blog">${words.blog}</a></li><li><a href="/tools">${words.tools}</a></li><li><a href="/signup">${words.getStarted}</a></li></ul></div>
</div>
<div class="legal"><span>© 2026 KiwiTeach Learning.</span><a href="/privacy">${words.privacy}</a><a href="/terms">${words.terms}</a><a href="/editorial-guidelines">${words.editorial}</a><a href="/sitemap">${words.sitemap}</a></div>
</footer>
${ctaBar(cta)}
</body>
</html>`;
}
