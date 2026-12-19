/**
 * One subject of one past paper as its own page (/neet/pyq/2024/physics,
 * /iiser/pyq/2023/mathematics): every question with its options, figure and
 * answer, the explanation for the first questions, and the chapters the
 * subject asked that year. A plain page written in full by the server, light
 * on phones; math is MathML from KaTeX, which browsers draw without fonts.
 */
import katex from 'katex';
import 'katex/contrib/mhchem';
import { escapeHtml, plainText } from './pyq-page';
import { answerIndex, imageKeys, imageUrl, storedOptions } from './question-store';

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
  },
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
  const byline = hi
    ? `<p class="updated">अपडेट: <time datetime="${updated}">${longDate(updated, 'hi')}</time> · KiwiTeach टीम द्वारा · <a href="/editorial-guidelines">हम सामग्री कैसे जाँचते हैं</a></p>`
    : `<p class="updated">Updated <time datetime="${updated}">${longDate(updated)}</time> · By the KiwiTeach team · <a href="/editorial-guidelines">How we check our content</a></p>`;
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
body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:#18181b;background:#fff;line-height:1.6}
a{color:#18181b}
.top{border-bottom:1px solid #e4e4e7}
.top nav,.wrap{max-width:860px;margin:0 auto;padding:14px 20px}
.top nav{display:flex;flex-wrap:wrap;gap:16px;align-items:center;font-size:.92rem}
.top nav a{text-decoration:none;color:#3f3f46}.top nav .brand{font-weight:700;color:#18181b;margin-right:auto}
.crumbs{font-size:.85rem;color:#71717a;margin:18px 0 0}.crumbs a{color:#52525b}
h1{font-size:clamp(1.7rem,4.5vw,2.5rem);line-height:1.15;letter-spacing:-.02em;margin:10px 0 10px}
.lead{color:#3f3f46;font-size:1.05rem;margin:0 0 16px}
.cta{display:inline-flex;gap:8px;align-items:center;border-radius:999px;background:#18181b;color:#fff;padding:11px 20px;text-decoration:none;font-weight:600}
.row{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.chip{display:inline-block;border:1px solid #d4d4d8;border-radius:999px;padding:4px 12px;font-size:.88rem;text-decoration:none;color:#27272a}
.chip.on{background:#18181b;color:#fff;border-color:#18181b}
.label{font-size:.78rem;text-transform:uppercase;letter-spacing:.08em;color:#71717a;margin:18px 0 4px}
table{border-collapse:collapse;width:100%;font-size:.93rem}
.chap td,.chap th{border-bottom:1px solid #e4e4e7;padding:6px 4px;text-align:left}.chap td:last-child,.chap th:last-child{text-align:right}
h2{font-size:1.25rem;margin:34px 0 6px;padding-top:18px;border-top:1px solid #e4e4e7}
h2 .note{display:block;font-size:.85rem;font-weight:400;color:#71717a}
h3{font-size:.85rem;text-transform:uppercase;letter-spacing:.1em;color:#52525b;margin:24px 0 4px}
.qs{list-style:none;padding:0;margin:0}
.q{border-bottom:1px solid #f0f0f2;padding:18px 0}
.q::before{content:attr(value) ".";font-weight:700;margin-right:6px;float:left}
.stem{overflow-x:auto}
.fig{text-align:center;margin:10px 0}.fig img{max-width:100%;max-height:300px}
.opts{list-style:none;padding:0;margin:10px 0 0;display:grid;gap:4px}
.opts img{max-width:220px;max-height:130px;vertical-align:middle;display:block;margin:4px 0}
.ol{color:#71717a;margin-right:4px}
.mt{margin:10px 0}.mt td,.mt th{border:1px solid #d4d4d8;padding:5px 8px;vertical-align:top;text-align:left}.mt th{background:#f4f4f5}
.ans{margin-top:10px;background:#f8f8f9;border-radius:10px;padding:8px 12px}
.ans summary{cursor:pointer;font-weight:600}
.ex{margin-top:6px;color:#3f3f46;font-size:.96rem}
.more{margin:6px 0 0;color:#71717a;font-size:.9rem}
.tag{margin:8px 0 0;font-size:.8rem;color:#71717a}
math{font-size:1.06em}
footer{border-top:1px solid #e4e4e7;margin-top:40px;font-size:.88rem;color:#71717a}
.src{margin:0 0 4px;font-size:.8rem;color:#71717a}.src a{color:#52525b}
.bars td{padding:3px 4px;border-bottom:1px solid #f0f0f2}.bars td:first-child{width:56px;color:#52525b}.bars td:last-child{width:40px;text-align:right}
.bar{display:block;height:10px;border-radius:5px;background:#18181b;min-width:2px}
.updated{margin:36px 0 0;font-size:.85rem;color:#71717a}.updated a{color:#52525b}
.chap a{text-decoration:none}.chap a:hover{text-decoration:underline}
</style>
</head>
<body>
<header class="top"><nav aria-label="Primary navigation">
<a class="brand" href="/">KiwiTeach</a>
<a href="${o.nav.hub.path}">${escapeHtml(o.nav.hub.name)}</a>
<a href="${o.nav.path}">${words.pastPapers}</a>
<a href="/blog">${words.blog}</a>
<a href="/pricing">${words.pricing}</a>
</nav></header>
<main class="wrap">
<nav class="crumbs" aria-label="${words.crumbs}">${crumbs
    .map((c, i) =>
      i === crumbs.length - 1
        ? escapeHtml(c.name)
        : `<a href="${c.item}">${escapeHtml(c.name)}</a>`,
    )
    .join(' › ')}</nav>
${o.main}
${byline}
</main>
<footer><div class="wrap">
<a href="/privacy">${words.privacy}</a> · <a href="/terms">${words.terms}</a> · <a href="/editorial-guidelines">${words.editorial}</a> · <a href="/sitemap">${words.sitemap}</a>
<p>© 2026 KiwiTeach Learning.</p>
</div></footer>
</body>
</html>`;
}
