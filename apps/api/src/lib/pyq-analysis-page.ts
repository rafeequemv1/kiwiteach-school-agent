/**
 * NEET paper analysis, one page per year (/neet/pyq/2024/analysis), built from
 * our own copy of the official papers: difficulty by subject, Class 11 vs 12,
 * how closely the questions follow NCERT, estimated solving time, the most
 * asked chapters, questions outside today's syllabus, the hardest questions
 * with explanations, and what changed from the paper before. A year with two
 * papers (2012 prelims and mains; 2026 main exam and re-exam) analyses each.
 *
 * Difficulty, time to solve and the NCERT section are KiwiTeach's own tags on
 * each question, and the pages say so.
 */
import { questionPageById } from './neet-question-pages';
import { escapeHtml } from './pyq-page';
import {
  chapterHref,
  chapterOf,
  NEET_SUBJECTS,
  ORIGIN,
  pageShell,
  questionItem,
  SESSION_NAMES,
  type SubjectRow,
} from './pyq-subject-page';

export type AnalysisRow = SubjectRow & {
  id: string;
  difficulty: string | null;
  time_to_solve: number | null;
  ncert_source: string | null;
  paper_code: string;
  exam_date: string | null;
};

type Meta = {
  chapter?: string;
  chapter_subject?: string;
  chapter_class?: number;
  old_chapter?: string;
  old_class?: number;
  syllabus_change?: string;
};

function metaOf(r: AnalysisRow): Meta {
  try {
    return (JSON.parse(r.meta) as Meta | null) ?? {};
  } catch {
    return {};
  }
}

/** Physics, Chemistry or Biology (Botany and Zoology together), as the paper counts them. */
const BIG_SUBJECTS = ['Physics', 'Chemistry', 'Biology'] as const;
type BigSubject = (typeof BIG_SUBJECTS)[number];

function bigSubject(r: AnalysisRow): BigSubject {
  const s = (metaOf(r).chapter_subject ?? r.section ?? r.subject ?? '').toLowerCase();
  if (s.startsWith('phys')) return 'Physics';
  if (s.startsWith('chem')) return 'Chemistry';
  return 'Biology';
}

function classOf(r: AnalysisRow): 11 | 12 | null {
  const m = metaOf(r);
  const c = Number(m.chapter_class ?? m.old_class);
  return c === 11 || c === 12 ? c : null;
}

/** Outside today's syllabus: a chapter or topic removed in 2024, or outside NCERT. */
function outsideSyllabus(r: AnalysisRow): boolean {
  const m = metaOf(r);
  return Boolean(m.syllabus_change) || (!m.chapter && Boolean(m.old_chapter));
}

/** The NCERT tag names a section the question comes straight from (not one it applies). */
function straightFromNcert(r: AnalysisRow): boolean {
  return Boolean(r.ncert_source) && !/applies this idea/i.test(r.ncert_source ?? '');
}

const DIFFICULTY_RANK: Record<string, number> = { easy: 1, medium: 2, hard: 3 };

export type Paper = { year: number; session: string; rows: AnalysisRow[] };

/** A year's papers in the order they were held (AIPMT prelims before mains). */
export function papersOf(rows: AnalysisRow[]): Paper[] {
  const by = new Map<string, Paper>();
  for (const r of rows) {
    const k = `${r.year}|${r.session}`;
    const p = by.get(k) ?? { year: r.year, session: r.session, rows: [] };
    p.rows.push(r);
    by.set(k, p);
  }
  const order = (p: Paper) =>
    `${p.year}|${p.rows[0]?.exam_date ?? ''}|${p.session === 'aipmt-prelims' ? 0 : 1}`;
  return [...by.values()].sort((a, b) => order(a).localeCompare(order(b)));
}

function paperName(p: Paper, many: boolean): string {
  const session = SESSION_NAMES[p.session] ?? p.session;
  if (p.session.startsWith('aipmt')) return `${session} ${p.year}`;
  return many || p.session !== 'main' ? `NEET ${p.year} (${session})` : `NEET ${p.year}`;
}

const pct = (n: number, of: number) => (of ? Math.round((100 * n) / of) : 0);

type Stats = {
  n: number;
  bySubject: Map<BigSubject, AnalysisRow[]>;
  easy: number;
  medium: number;
  hard: number;
  c11: number;
  c12: number;
  ncertStraight: number;
  outside: number;
  minutes: number;
  chapters: Map<string, { name: string; subject: BigSubject; href: string | null; n: number }>;
};

function stats(rows: AnalysisRow[]): Stats {
  const bySubject = new Map<BigSubject, AnalysisRow[]>(BIG_SUBJECTS.map((s) => [s, []]));
  const chapters: Stats['chapters'] = new Map();
  let easy = 0;
  let medium = 0;
  let hard = 0;
  let c11 = 0;
  let c12 = 0;
  let ncertStraight = 0;
  let outside = 0;
  let seconds = 0;
  for (const r of rows) {
    const s = bigSubject(r);
    bySubject.get(s)?.push(r);
    if (r.difficulty === 'easy') easy++;
    else if (r.difficulty === 'medium') medium++;
    else if (r.difficulty === 'hard') hard++;
    const c = classOf(r);
    if (c === 11) c11++;
    else if (c === 12) c12++;
    if (straightFromNcert(r)) ncertStraight++;
    if (outsideSyllabus(r)) outside++;
    seconds += r.time_to_solve ?? 0;
    const name = chapterOf(r);
    if (name) {
      const ch = chapters.get(name) ?? { name, subject: s, href: chapterHref(r), n: 0 };
      ch.n++;
      chapters.set(name, ch);
    }
  }
  return {
    n: rows.length,
    bySubject,
    easy,
    medium,
    hard,
    c11,
    c12,
    ncertStraight,
    outside,
    minutes: Math.round(seconds / 60),
    chapters,
  };
}

/** NEET papers of 2021–2024 had 200 questions, of which a candidate answered 180. */
function sectionBNote(p: Paper): string {
  return p.rows.length === 200 && p.year >= 2021 && p.year <= 2024
    ? ' The paper had 200 questions: in each subject, Section B had 15 questions of which a candidate answered any 10, so 180 counted.'
    : '';
}

function difficultyTable(st: Stats): string {
  const row = (label: string, rows: AnalysisRow[]) => {
    const e = rows.filter((r) => r.difficulty === 'easy').length;
    const m = rows.filter((r) => r.difficulty === 'medium').length;
    const h = rows.filter((r) => r.difficulty === 'hard').length;
    const min = Math.round(rows.reduce((t, r) => t + (r.time_to_solve ?? 0), 0) / 60);
    return `<tr><td>${label}</td><td>${rows.length}</td><td>${e} (${pct(e, rows.length)}%)</td><td>${m} (${pct(m, rows.length)}%)</td><td>${h}</td><td>${min} min</td></tr>`;
  };
  const all = [...st.bySubject.values()].flat();
  return `<table class="chap an"><thead><tr><th>Subject</th><th>Questions</th><th>Easy</th><th>Medium</th><th>Hard</th><th>Time to solve</th></tr></thead><tbody>${BIG_SUBJECTS.map(
    (s) => row(s, st.bySubject.get(s) ?? []),
  ).join('')}${row('<strong>Total</strong>', all)}</tbody></table>`;
}

function classTable(st: Stats): string {
  const rows = BIG_SUBJECTS.map((s) => {
    const qs = st.bySubject.get(s) ?? [];
    const a = qs.filter((r) => classOf(r) === 11).length;
    const b = qs.filter((r) => classOf(r) === 12).length;
    return `<tr><td>${s}</td><td>${a}</td><td>${b}</td></tr>`;
  }).join('');
  return `<table class="chap an"><thead><tr><th>Subject</th><th>Class 11</th><th>Class 12</th></tr></thead><tbody>${rows}<tr><td><strong>Total</strong></td><td>${st.c11}</td><td>${st.c12}</td></tr></tbody></table>`;
}

function topChapters(st: Stats): string {
  return BIG_SUBJECTS.map((s) => {
    const top = [...st.chapters.values()]
      .filter((c) => c.subject === s)
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
      .slice(0, 6);
    if (top.length === 0) return '';
    return `<h3>${s}</h3><table class="chap"><tbody>${top
      .map(
        (c) =>
          `<tr><td>${c.href ? `<a href="${c.href}">${escapeHtml(c.name)}</a>` : escapeHtml(c.name)}</td><td>${c.n}</td></tr>`,
      )
      .join('')}</tbody></table>`;
  }).join('');
}

/** The five hardest questions not in the mock tests: hardest rating first, then longest to solve. */
export function hardest(rows: AnalysisRow[], hidden: ReadonlySet<string>, n = 5): AnalysisRow[] {
  return rows
    .filter((r) => !hidden.has(r.id) && r.explanation)
    .sort(
      (a, b) =>
        (DIFFICULTY_RANK[b.difficulty ?? ''] ?? 0) - (DIFFICULTY_RANK[a.difficulty ?? ''] ?? 0) ||
        (b.time_to_solve ?? 0) - (a.time_to_solve ?? 0) ||
        a.question_number - b.question_number,
    )
    .slice(0, n);
}

function change(now: number, before: number, unit = ' points'): string {
  const d = now - before;
  if (d === 0) return 'no change';
  return `${d > 0 ? 'up' : 'down'} ${Math.abs(d)}${unit}`;
}

function whatChanged(p: Paper, st: Stats, prev: Paper | undefined, many: boolean): string {
  if (!prev) return '';
  const ps = stats(prev.rows);
  const share = (s: Stats, k: number) => pct(k, s.n);
  const moves = new Map<string, { name: string; href: string | null; d: number }>();
  for (const c of st.chapters.values()) moves.set(c.name, { name: c.name, href: c.href, d: c.n });
  for (const c of ps.chapters.values()) {
    const m = moves.get(c.name) ?? { name: c.name, href: c.href, d: 0 };
    m.d -= c.n;
    moves.set(c.name, m);
  }
  const sorted = [...moves.values()].sort((a, b) => b.d - a.d || a.name.localeCompare(b.name));
  const link = (m: { name: string; href: string | null; d: number }) =>
    `${m.href ? `<a href="${m.href}">${escapeHtml(m.name)}</a>` : escapeHtml(m.name)} (${m.d > 0 ? '+' : ''}${m.d})`;
  const up = sorted.filter((m) => m.d > 0).slice(0, 4);
  const down = sorted
    .filter((m) => m.d < 0)
    .reverse()
    .slice(0, 4);
  const prevName = paperName(prev, many || prev.year === p.year);
  return `<h3>What changed from ${escapeHtml(prevName)}</h3>
<ul>
<li>Easy questions: ${share(st, st.easy)}% of the paper, ${change(share(st, st.easy), share(ps, ps.easy))} (from ${share(ps, ps.easy)}%).</li>
<li>Class 11 questions: ${share(st, st.c11)}%, ${change(share(st, st.c11), share(ps, ps.c11))} (from ${share(ps, ps.c11)}%).</li>
<li>Questions straight from an NCERT section: ${share(st, st.ncertStraight)}%, ${change(share(st, st.ncertStraight), share(ps, ps.ncertStraight))} (from ${share(ps, ps.ncertStraight)}%).</li>
${up.length ? `<li>Chapters asked more: ${up.map(link).join(', ')}.</li>` : ''}
${down.length ? `<li>Chapters asked less: ${down.map(link).join(', ')}.</li>` : ''}
</ul>`;
}

function paperSectionHtml(
  p: Paper,
  prev: Paper | undefined,
  many: boolean,
  hidden: ReadonlySet<string>,
): string {
  const st = stats(p.rows);
  const name = paperName(p, many);
  const id = many ? ` id="${p.session}"` : '';
  const hard = hardest(p.rows, hidden)
    .map((r, i) => {
      const own = questionPageById(r.id);
      return questionItem(r, {
        alt: `Figure for ${name} question ${r.question_number}`,
        explain: true,
        more: '',
        index: i + 1,
        source: `Question ${r.question_number} · ${escapeHtml(bigSubject(r))} · ${escapeHtml(r.difficulty ?? '')}${r.time_to_solve ? ` · about ${r.time_to_solve} s` : ''}${own ? ` · <a href="/neet/questions/${own.slug}">Question page</a>` : ''}`,
        chapterLink: true,
      });
    })
    .join('');
  return `<h2${id}>${escapeHtml(name)}${many ? '' : ' at a glance'}</h2>
<p>${st.n} questions: ${BIG_SUBJECTS.map((s) => `${s} ${st.bySubject.get(s)?.length ?? 0}`).join(', ')}.${sectionBNote(p)} By our rating, <strong>${pct(st.easy, st.n)}% were easy</strong>, ${pct(st.medium, st.n)}% medium and ${pct(st.hard, st.n)}% hard. ${st.c11} questions came from Class 11 chapters and ${st.c12} from Class 12. ${pct(st.ncertStraight, st.n)}% point straight to an NCERT section; the rest apply an NCERT idea to a new situation.${st.outside ? ` ${st.outside} questions are on chapters or topics that are no longer in the NEET syllabus.` : ''} Solving every question once takes about ${st.minutes} minutes by our estimate, against 180 minutes in the exam.</p>
<h3>Difficulty by subject</h3>
${difficultyTable(st)}
<h3>Class 11 vs Class 12</h3>
${classTable(st)}
<h3>Most asked chapters</h3>
${topChapters(st)}
${whatChanged(p, st, prev, many)}
${hard ? `<h3>The hardest questions, with explanations</h3><ol class="qs">${hard}</ol>` : ''}
<p><a href="/neet/pyq/${p.year}">Attend ${escapeHtml(name)} as a timed test →</a></p>`;
}

/** The analysis page of one year, or null when the year has no paper. */
export function analysisPage(opts: {
  year: number;
  rows: AnalysisRow[];
  /** Question ids never shown in full on public pages (the mock tests). */
  hidden: ReadonlySet<string>;
  years: readonly number[];
}): string | null {
  const { year } = opts;
  const all = papersOf(opts.rows);
  const papers = all.filter((p) => p.year === year);
  if (papers.length === 0) return null;
  const many = papers.length > 1;
  const first = papers[0] as Paper;
  const st = stats(first.rows);
  const url = `${ORIGIN}/neet/pyq/${year}/analysis`;
  const pageTitle = `NEET ${year} paper analysis: chapters, difficulty | KiwiTeach`;
  const description = `NEET ${year} question paper analysis from the official paper: ${pct(st.easy, st.n)}% easy questions by our rating, ${st.c11} Class 11 and ${st.c12} Class 12 questions, the most asked chapters, NCERT coverage, the hardest questions with solutions and what changed from the year before.`;
  const crumbs = [
    { name: 'Home', item: `${ORIGIN}/` },
    { name: 'NEET', item: `${ORIGIN}/neet` },
    { name: 'Past papers', item: `${ORIGIN}/neet/pyq` },
    { name: String(year), item: `${ORIGIN}/neet/pyq/${year}` },
    { name: 'Analysis', item: url },
  ];
  const label = many ? `the ${paperName(first, true)}` : `the NEET ${year} paper`;
  const top3 = [...st.chapters.values()].sort((a, b) => b.n - a.n).slice(0, 3);
  const faqs = [
    {
      q: `Was NEET ${year} easy or hard?`,
      a: `By KiwiTeach's rating of each question, ${label} had ${st.easy} easy (${pct(st.easy, st.n)}%), ${st.medium} medium and ${st.hard} hard questions out of ${st.n}.`,
    },
    {
      q: `How many NEET ${year} questions were from Class 11 and Class 12?`,
      a: `${label.charAt(0).toUpperCase()}${label.slice(1)} had ${st.c11} questions from Class 11 chapters and ${st.c12} from Class 12 chapters, by the NCERT chapter each question is tagged to.`,
    },
    {
      q: `Which chapters had the most questions in NEET ${year}?`,
      a: `In ${label}: ${top3.map((c) => `${c.name} (${c.n})`).join(', ')}.`,
    },
  ];
  const sections = papers
    .map((p) => paperSectionHtml(p, all[all.indexOf(p) - 1], many, opts.hidden))
    .join('');
  const sorted = [...opts.years].sort((a, b) => a - b);
  const i = sorted.indexOf(year);
  const prevYear = i > 0 ? sorted[i - 1] : undefined;
  const nextYear = i >= 0 && i < sorted.length - 1 ? sorted[i + 1] : undefined;
  const jump = many
    ? `<div class="row">${papers.map((p) => `<a class="chip" href="#${p.session}">${escapeHtml(paperName(p, true))}</a>`).join('')}</div>`
    : '';
  const main = `<style>.an td:not(:first-child),.an th:not(:first-child){text-align:right}.an td,.an th{white-space:nowrap}.qs .src{font-size:.82rem}</style>
<h1>NEET ${year} paper analysis</h1>
<p class="lead">How the NEET ${year} ${many ? 'papers were' : 'paper was'} built, question by question: difficulty by subject, the Class 11 and Class 12 split, how closely the questions follow NCERT, the most asked chapters, the hardest questions with explanations, and what changed from the paper before. Counted from the official ${many ? 'papers' : 'paper'}; difficulty, time to solve and NCERT sections are KiwiTeach's own tags on each question.</p>
${jump}
<p><a class="cta" href="/neet/pyq/${year}">Attend NEET ${year} as a timed test →</a></p>
${sections}
<h2>More on NEET ${year}</h2>
<p><a href="/neet/pyq/${year}/physics">Physics questions</a> · <a href="/neet/pyq/${year}/chemistry">Chemistry questions</a> · <a href="/neet/pyq/${year}/biology">Biology questions</a> · <a href="/neet/chapter-weightage">Chapter-wise weightage across all years</a></p>
<p>${prevYear ? `<a href="/neet/pyq/${prevYear}/analysis">← NEET ${prevYear} analysis</a>` : ''}${prevYear && nextYear ? ' · ' : ''}${nextYear ? `<a href="/neet/pyq/${nextYear}/analysis">NEET ${nextYear} analysis →</a>` : ''}</p>
<h2>Questions about the NEET ${year} paper</h2>
${faqs.map((f) => `<h3 style="text-transform:none;letter-spacing:0;font-size:1rem;color:#18181b">${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('\n')}
<p class="tag">How we count: every question of the official paper is tagged by KiwiTeach with its NCERT chapter and class, a difficulty rating (easy, medium or hard), the time a well-prepared student needs, and the NCERT section it comes from. "Straight from NCERT" means the tag names a section whose content the question asks directly; the rest apply an NCERT idea. Chapters follow the current NCERT books; questions on chapters since removed are named as such. See our <a href="/editorial-guidelines">editorial guidelines</a>.</p>
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld: [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: pageTitle,
        description,
        inLanguage: 'en-IN',
        isPartOf: { '@id': `${ORIGIN}/#website` },
        about: { '@type': 'Thing', name: `NEET ${year} question paper` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((c, n) => ({
          '@type': 'ListItem',
          position: n + 1,
          name: c.name,
          item: c.item,
        })),
      },
    ],
    nav: NEET_SUBJECTS,
    main,
  });
}
