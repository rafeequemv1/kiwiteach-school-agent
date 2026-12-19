/**
 * NEET pages built from our own data on the past papers:
 *   /neet/most-repeated-topics        NCERT sections asked in the most years (neet-ncert-sections.ts)
 *   /neet/biology-diagram-questions   every Botany and Zoology question with a figure
 *   /neet/deleted-syllabus            questions from chapters and topics no longer in the syllabus
 * Every number is counted from the published papers; official facts link to their source.
 */
import { mostRepeated, NCERT_SECTIONS, type NcertSection, span } from './neet-ncert-sections';
import { escapeHtml, plainText } from './pyq-page';
import {
  NEET_SUBJECTS,
  ORIGIN,
  pageShell,
  questionItem,
  SESSION_NAMES,
  type SubjectRow,
  subjectSlug,
} from './pyq-subject-page';

type Faq = { q: string; a: string };

const STYLE =
  '<style>.box{background:#f4f4f5;border-radius:12px;padding:4px 16px;margin:8px 0 12px}.n{color:#71717a;font-size:.86rem}.scroll{overflow-x:auto}table.chap td:first-child{text-align:left}</style>';

/** Questions shown with their full explanation to visitors, as on the chapter pages. */
const EXPLAINED = 10;

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function shell(o: {
  path: string;
  crumb: string;
  title: string;
  description: string;
  main: string;
  faqs: Faq[];
  extraLd?: unknown[];
}): string {
  const url = `${ORIGIN}${o.path}`;
  const crumbs = [
    { name: 'Home', item: `${ORIGIN}/` },
    { name: 'NEET', item: `${ORIGIN}/neet` },
    { name: o.crumb, item: url },
  ];
  const ld = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: o.title,
      description: o.description,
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
      '@type': 'FAQPage',
      mainEntity: o.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
    ...(o.extraLd ?? []),
  ];
  const main = `${o.main}
<h2>Questions</h2>
${o.faqs.map((f) => `<h3>${escapeHtml(f.q)}</h3>\n<p>${escapeHtml(f.a)}</p>`).join('\n')}
<p class="chips"><a class="chip" href="/neet/chapter-weightage">Chapter weightage</a><a class="chip" href="/neet/syllabus">Syllabus</a><a class="chip" href="/neet/most-repeated-topics">Most repeated topics</a><a class="chip" href="/neet/biology-diagram-questions">Biology diagram questions</a><a class="chip" href="/neet/deleted-syllabus">Deleted syllabus</a><a class="chip" href="/neet/questions">Question bank</a><a class="chip" href="/neet/preparation-strategy">Preparation strategy</a><a class="chip" href="/neet/best-books">Best books</a><a class="chip" href="/neet/cutoff">Cutoff</a></p>
<p style="margin-top:24px"><a class="cta" href="/neet/mock-tests#neet-tests">Take a NEET chapter test →</a></p>
${STYLE}`;
  return pageShell({
    title: o.title,
    description: o.description,
    url,
    crumbs,
    ld,
    nav: NEET_SUBJECTS,
    main,
  });
}

const GROUPS = [
  { key: 'physics', name: 'Physics', prefixes: ['physics/'] },
  { key: 'chemistry', name: 'Chemistry', prefixes: ['chemistry/'] },
  { key: 'biology', name: 'Biology', prefixes: ['botany/', 'zoology/'] },
];

/** A chapter's name, from the chapter slug ("current-electricity" → "Current Electricity"). */
function chapterName(chapter: string, names: Map<string, string>): string {
  return (
    names.get(chapter) ??
    (chapter.split('/')[1] ?? chapter)
      .split('-')
      .map((w) => (['and', 'of', 'in', 'the'].includes(w) ? w : titleCase(w)))
      .join(' ')
  );
}

/** /neet/most-repeated-topics: the NCERT sections NEET asks year after year. */
export function mostRepeatedPage(opts: {
  /** "<subject>/<slug>" → chapter name, from the chapter index. */
  names: Map<string, string>;
  /** Papers counted, and their years. */
  papers: number;
  years: number[];
}): string {
  const y0 = opts.years[0] ?? 2012;
  const y1 = opts.years[opts.years.length - 1] ?? 2026;
  const totalYears = opts.years.length;
  const counted = NCERT_SECTIONS.reduce((n, s) => n + s.questions, 0);
  const row = (s: NcertSection) =>
    `<tr><td><strong>${escapeHtml(s.section)} ${escapeHtml(s.title)}</strong><br><a href="/neet/pyq/${s.chapter}#ncert">${escapeHtml(chapterName(s.chapter, opts.names))}</a> <span class="n">(Class ${s.cls})</span></td><td>${s.years.length} of ${totalYears}</td><td>${s.questions}</td><td class="n">${s.years.join(', ')}</td></tr>`;
  const sections = GROUPS.map((g) => {
    const list = mostRepeated(g.prefixes, 15);
    return `<h2 id="${g.key}">${g.name}: the 15 most repeated NCERT sections</h2>
<div class="scroll"><table class="chap"><thead><tr><th>NCERT section and chapter</th><th>Years asked</th><th>Questions</th><th>Years</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>`;
  }).join('\n');
  const top = mostRepeated(['physics/', 'chemistry/', 'botany/', 'zoology/'], 3);
  const topLine = top
    .map(
      (s) =>
        `${s.section} ${s.title} (${chapterName(s.chapter, opts.names)}, ${s.years.length} years)`,
    )
    .join('; ');
  const every = NCERT_SECTIONS.filter((s) => s.years.length >= Math.ceil(totalYears * 0.6)).length;
  const main = `<h1>Most repeated NEET topics: the NCERT sections asked year after year (${y0}–${y1})</h1>
<div class="box"><p>We traced every question of the ${opts.papers} NEET papers from ${y0} to ${y1} to the NCERT section it tests. <strong>${counted} questions</strong> map to <strong>${NCERT_SECTIONS.length} sections</strong>. Some sections come back almost every year: the most repeated are ${escapeHtml(topLine)}. ${every} sections were asked in at least ${Math.ceil(totalYears * 0.6)} of the ${totalYears} years.</p></div>
<p>Questions rarely repeat word for word; what repeats is the topic. Revising these sections from the NCERT book, and then attempting their past questions, covers the parts of the syllabus NEET returns to most.</p>
<p class="label">Jump to</p>
<div class="row">${GROUPS.map((g) => `<a class="chip" href="#${g.key}">${g.name}</a>`).join('')}<a class="chip" href="#method">How we counted</a></div>
${sections}
<h2 id="method">How we counted</h2>
<p>Each question has the NCERT source it was checked against, for example "NCERT Class 12 Physics, Chapter 3 Current Electricity, Section 3.9 Electrical Energy, Power". A question is counted under the section it cites (the first one when it cites two). <strong>Years asked</strong> is the number of different years with at least one question on that section, out of ${totalYears} (${y0}–${y1}); years with two papers count once. Questions from chapters removed from the syllabus, and questions whose topic is not in a current NCERT section, are left out. Every chapter page shows all of its sections under "NCERT sections asked".</p>`;
  return shell({
    path: '/neet/most-repeated-topics',
    crumb: 'Most repeated topics',
    title: `Most repeated NEET topics ${y0}–${y1} | KiwiTeach`,
    description: `The NCERT sections NEET asks year after year, counted from all ${opts.papers} papers ${y0}–${y1}: the 15 most repeated in Physics, Chemistry and Biology, how many years each was asked and the chapter it is in.`,
    main,
    faqs: [
      {
        q: 'Do NEET questions repeat?',
        a: `Rarely word for word, but topics repeat a lot. Of ${NCERT_SECTIONS.length} NCERT sections asked in ${y0}–${y1}, ${every} came up in at least ${Math.ceil(totalYears * 0.6)} different years.`,
      },
      {
        q: 'Which NEET topic is asked most often?',
        a: `Over ${y0}–${y1}: ${topLine}.`,
      },
      {
        q: 'Is NCERT enough for NEET?',
        a: `NEET is set from the NMC syllabus, and almost every question we checked maps to a section of the NCERT Class 11 or 12 books: ${counted} of the in-syllabus questions are traced to a current NCERT section.`,
      },
    ],
  });
}

/** /neet/biology-diagram-questions: Botany and Zoology questions with a figure. */
export function biologyDiagramsPage(opts: {
  rows: SubjectRow[];
  hidden: ReadonlySet<string>;
}): string {
  const rows = opts.rows.filter((r) => !opts.hidden.has((r as SubjectRow & { id: string }).id));
  const n = rows.length;
  const years = [...new Set(rows.map((r) => r.year))].sort((a, b) => a - b);
  const byChapter = new Map<string, number>();
  for (const r of rows) {
    const meta = (() => {
      try {
        return JSON.parse(String(r.meta ?? '{}')) as { chapter?: string };
      } catch {
        return {};
      }
    })();
    const ch = meta.chapter ?? 'Other';
    byChapter.set(ch, (byChapter.get(ch) ?? 0) + 1);
  }
  const chapters = [...byChapter].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const list = rows
    .map((r, i) => {
      const session = SESSION_NAMES[r.session] ? ` ${SESSION_NAMES[r.session]}` : '';
      return questionItem(r, {
        alt: `Diagram in NEET ${r.year} question ${r.question_number}${r.topic ? `, ${plainText(r.topic)}` : ''}`,
        explain: i < EXPLAINED,
        more: 'Sign in to KiwiTeach to see the explanation for this question.',
        index: i + 1,
        chapterLink: true,
        source: `<a href="/neet/pyq/${r.year}/${subjectSlug(r)}#q${r.question_number}">NEET ${r.year}${escapeHtml(session)}</a> · Question ${r.question_number}`,
      });
    })
    .join('');
  const main = `<h1>NEET biology diagram questions: every Botany and Zoology question with a figure</h1>
<div class="box"><p><strong>${n} NEET questions</strong> from ${years[0] ?? ''} to ${years[years.length - 1] ?? ''} ask you to read a biology diagram: a labelled structure, a life cycle, a graph or a cross. Each is shown with its figure and answer; the first ${EXPLAINED} have the full explanation. The chapters with the most: ${chapters
    .slice(0, 4)
    .map(([c, k]) => `${escapeHtml(c)} (${k})`)
    .join(', ')}.</p></div>
<p>NEET draws its biology figures from the NCERT books, so the diagrams to know are the labelled figures in the Class 11 and 12 Biology textbooks. Practise reading them here: try each question, then open the answer.</p>
<h2>Chapters with diagram questions</h2>
<table class="chap"><thead><tr><th>Chapter</th><th>Questions</th></tr></thead><tbody>${chapters.map(([c, k]) => `<tr><td>${escapeHtml(c)}</td><td>${k}</td></tr>`).join('')}</tbody></table>
<h2>All ${n} diagram questions, newest first</h2>
<ol class="qs">${list}</ol>
<p class="n">Questions used in the KiwiTeach full mock tests are kept for the mocks and not shown here. Physics and Chemistry figure questions are on their <a href="/neet/pyq/physics">chapter pages</a>.</p>`;
  return shell({
    path: '/neet/biology-diagram-questions',
    crumb: 'Biology diagram questions',
    title: 'NEET biology diagram questions with answers | KiwiTeach',
    description: `${n} NEET Botany and Zoology past questions based on a diagram, with the figure, answer and explanation, chapter by chapter.`,
    main,
    faqs: [
      {
        q: 'Are NEET biology diagrams taken from NCERT?',
        a: 'The figures in NEET biology questions are based on the labelled diagrams of the NCERT Class 11 and 12 Biology books, so those are the diagrams to revise.',
      },
      {
        q: 'How many diagram questions come in NEET biology?',
        a: `Over ${years[0] ?? ''}–${years[years.length - 1] ?? ''} we counted ${n} Botany and Zoology questions with a figure (excluding those kept for our mocks), a small part of the 90 Biology questions a year: most biology questions are text.`,
      },
    ],
  });
}

export type RemovedSource = { label: string; href: string; date: string };

/** /neet/deleted-syllabus: questions from chapters and topics no longer in the syllabus. */
export function deletedSyllabusPage(opts: {
  rows: SubjectRow[];
  sources: RemovedSource[];
  checked: string;
  /** One line on what changed, from the official notice. */
  summary: string;
}): string {
  type Meta = {
    old_chapter?: string;
    old_class?: number;
    old_chapter_removed?: number;
    syllabus_change?: string;
    chapter?: string;
  };
  const meta = (r: SubjectRow): Meta => {
    try {
      return JSON.parse(String(r.meta ?? '{}')) as Meta;
    } catch {
      return {};
    }
  };
  const removedCh = new Map<string, { subject: string; cls: number; rows: SubjectRow[] }>();
  const topics = new Map<string, { subject: string; rows: SubjectRow[] }>();
  let outside = 0;
  for (const r of opts.rows) {
    const m = meta(r);
    if (m.syllabus_change === 'outside_ncert') {
      outside++;
      continue;
    }
    const name = m.old_chapter ?? m.chapter ?? 'Other';
    if (m.old_chapter_removed) {
      const e = removedCh.get(name) ?? {
        subject: r.subject ?? '',
        cls: m.old_class ?? 0,
        rows: [],
      };
      e.rows.push(r);
      removedCh.set(name, e);
    } else {
      const e = topics.get(name) ?? { subject: r.subject ?? '', rows: [] };
      e.rows.push(r);
      topics.set(name, e);
    }
  }
  const chRows = [...removedCh].sort((a, b) => b[1].rows.length - a[1].rows.length);
  const tRows = [...topics].sort((a, b) => b[1].rows.length - a[1].rows.length);
  const chTotal = chRows.reduce((n, [, e]) => n + e.rows.length, 0);
  const tTotal = tRows.reduce((n, [, e]) => n + e.rows.length, 0);
  const last = (rows: SubjectRow[]) => Math.max(...rows.map((r) => r.year));
  const qline = (r: SubjectRow) => {
    const text = plainText(r.stem).replace(/^\s*(?:Q\.?\s*)?\d{1,3}[.)]\s+/, '');
    return `<li><a href="/neet/pyq/${r.year}/${subjectSlug(r)}#q${r.question_number}">NEET ${r.year}, Q${r.question_number}</a>: ${escapeHtml(text.length > 140 ? `${text.slice(0, 137)}…` : text)}</li>`;
  };
  const groupList = (list: [string, { rows: SubjectRow[] }][]) =>
    list
      .map(
        ([name, e]) =>
          `<details><summary><strong>${escapeHtml(name)}</strong>: ${e.rows.length} questions</summary><ul>${e.rows.map(qline).join('')}</ul></details>`,
      )
      .join('\n');
  const main = `<h1>NEET deleted syllabus: chapters and topics removed in 2024, and their past questions</h1>
<div class="box"><p>${opts.summary} In the NEET papers from 2012 to 2023, <strong>${chTotal} questions</strong> came from the <strong>${chRows.length} chapters</strong> that were removed, and <strong>${tTotal} more</strong> from topics removed inside chapters that stayed. Under the current syllabus you do not need to study them; they are listed here so you know which past questions to skip.</p></div>
<h2>Chapters removed from the NEET syllabus</h2>
<table class="chap"><thead><tr><th>Chapter</th><th>Subject</th><th>Class</th><th>Past questions</th><th>Last asked</th></tr></thead><tbody>${chRows
    .map(
      ([name, e]) =>
        `<tr><td>${escapeHtml(name)}</td><td>${escapeHtml(titleCase(e.subject))}</td><td>${e.cls || '–'}</td><td>${e.rows.length}</td><td>${last(e.rows)}</td></tr>`,
    )
    .join('')}</tbody></table>
<h2>Topics removed inside chapters that stayed</h2>
<p>These chapters are still in the syllabus, but the questions below test a part that was removed (for example a topic dropped from the NCERT chapter).</p>
<table class="chap"><thead><tr><th>Chapter</th><th>Subject</th><th>Past questions on removed topics</th><th>Last asked</th></tr></thead><tbody>${tRows
    .map(
      ([name, e]) =>
        `<tr><td>${escapeHtml(name)}</td><td>${escapeHtml(titleCase(e.subject))}</td><td>${e.rows.length}</td><td>${last(e.rows)}</td></tr>`,
    )
    .join('')}</tbody></table>
<h2>The past questions, by chapter</h2>
<p>Open a chapter to see its questions; each links to the full question in its paper.</p>
<h3>From removed chapters</h3>
${groupList(chRows)}
<h3>From removed topics</h3>
${groupList(tRows)}
${outside ? `<p class="n">${outside} other past questions test something outside the NCERT books altogether; they are marked on their paper pages.</p>` : ''}
<h2>Official sources</h2>
<ul>${opts.sources.map((s) => `<li>${escapeHtml(s.label)}, ${escapeHtml(s.date)}: <a href="${s.href}" rel="nofollow">${escapeHtml(new URL(s.href).hostname)}</a></li>`).join('')}</ul>
<p class="n">Which chapter or topic a question belongs to was decided by KiwiTeach against the current NCERT books and NMC syllabus. Last checked ${escapeHtml(opts.checked)}. See the <a href="/neet/syllabus">current syllabus by unit</a>.</p>`;
  return shell({
    path: '/neet/deleted-syllabus',
    crumb: 'Deleted syllabus',
    title: 'NEET deleted syllabus: chapters removed in 2024 | KiwiTeach',
    description: `The chapters and topics removed from the NEET (UG) syllabus in 2024, from the official notice, with the ${chTotal + tTotal} past NEET questions that came from them, so you know what to skip.`,
    main,
    faqs: [
      {
        q: 'Which chapters were removed from the NEET syllabus?',
        a: `${chRows.map(([n]) => n).join(', ')}.`,
      },
      {
        q: 'Should I study deleted chapters for NEET?',
        a: 'Not while the current syllabus applies. NEET (UG) is set from the syllabus NMC notifies, and these chapters are not in it, so questions from them in older papers can be skipped when you practise. Check the NMC syllabus for NEET 2027 when it is notified.',
      },
    ],
  });
}

export { span };
