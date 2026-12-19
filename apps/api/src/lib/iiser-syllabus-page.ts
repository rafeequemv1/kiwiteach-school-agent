/**
 * /iiser/syllabus: the IAT syllabus as the IAT 2026 Information Brochure
 * lists it (subject, unit and chapter headings; @kiwiteach/shared/iat), and
 * from our papers how many questions each chapter got (meta.chapter, counted
 * by pyq-public.ts chapterNameCounts). IAT questions carry a chapter name but
 * no chapter page yet, so chapters are not linked.
 */
import { BROCHURE, IAT_CHECKED, IAT_SYLLABUS, NEXT_IAT } from '@kiwiteach/shared/iat';
import { type Faq, iiserShell, nextIatNote } from './iiser-shell';
import { escapeHtml } from './pyq-page';

/** Questions with one chapter name in one subject and year (from our papers). */
export type ChapterNameCount = {
  sec: string;
  chapter: string | null;
  year: number;
  questions: number;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const fmt = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

export const SYLLABUS_FAQS: Faq[] = [
  {
    q: 'What is the syllabus of the IISER Aptitude Test?',
    a: `Biology, Chemistry, Mathematics and Physics at the Class 11 and 12 level. The IAT ${BROCHURE.year} brochure lists the chapters for each subject; their names follow the chapters of the NCERT Class 11 and 12 books.`,
  },
  {
    q: 'Is the IAT syllabus the same as NCERT?',
    a: 'The brochure does not name a textbook, but its chapter headings are the NCERT Class 11 and 12 chapter titles, so the NCERT books cover it. Read the brochure for the topics under each chapter.',
  },
  {
    q: `Is the IAT ${NEXT_IAT.year} syllabus out?`,
    a: `Not yet (checked ${IAT_CHECKED}). The admissions site says the updated syllabus will be released soon; until then the IAT ${BROCHURE.year} syllabus is the latest official one.`,
  },
  {
    q: 'Do PCB students need Mathematics for IAT?',
    a: `The paper has ${BROCHURE.questionsPerSubject} questions in each of the four subjects, Mathematics included. For the BS-MS programme the brochure asks for at least three of Biology, Chemistry, Mathematics and Physics in Class 12; some programmes (Kolkata CDS, Bhopal B.Tech and BS Economics, Tirupati BS) need Mathematics.`,
  },
];

export function iiserSyllabusPage(opts: { counts: ChapterNameCount[] }): string {
  const years = [...new Set(opts.counts.map((c) => c.year))].sort((a, b) => a - b);
  const papers = years.length || 1;
  const y0 = years[0];
  const y1 = years[years.length - 1];
  const span = y0 ? `${y0}–${y1}` : '';

  const sections = IAT_SYLLABUS.map((s) => {
    const key = s.subject.toLowerCase();
    const grouped = s.groups.some((g) => g.name);
    const lead = grouped
      ? `The brochure lists these ${s.subject} units and chapters:`
      : `The brochure lists ${s.groups.reduce((n, g) => n + g.chapters.length, 0)} ${s.subject} chapters:`;
    const official = s.groups
      .map((g) =>
        g.name
          ? `<li><strong>${escapeHtml(g.name)}</strong>${g.chapters.length ? `: ${g.chapters.map(escapeHtml).join('; ')}` : ''}</li>`
          : g.chapters.map((c) => `<li>${escapeHtml(c)}</li>`).join(''),
      )
      .join('');
    // Our questions in this subject, by the chapter name they were tagged with.
    const byChapter = new Map<string, { total: number; years: Set<number> }>();
    let tagged = 0;
    for (const c of opts.counts) {
      if (cap(c.sec) !== s.subject || !c.chapter) continue;
      const e = byChapter.get(c.chapter) ?? { total: 0, years: new Set<number>() };
      e.total += c.questions;
      e.years.add(c.year);
      byChapter.set(c.chapter, e);
      tagged += c.questions;
    }
    const ranked = [...byChapter].sort(
      (a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0]),
    );
    const rows = ranked
      .map(
        ([name, e]) =>
          `<tr><td>${escapeHtml(name)}</td><td class="r">${e.total}</td><td class="r">${fmt(e.total / papers)}</td><td class="r">${e.years.size} of ${papers}</td></tr>`,
      )
      .join('');
    const top = ranked
      .slice(0, 3)
      .map(([name]) => escapeHtml(name))
      .join(', ');
    return `<h2 id="${key}">${s.subject} syllabus</h2>
<p>${lead}</p>
<ul class="syl">${official}</ul>
${
  rows
    ? `<h3>${s.subject} questions by chapter, IAT ${span}</h3>
<p>${tagged} ${s.subject} questions in our ${papers} papers${top ? `; asked most: ${top}` : ''}. Questions of a year: <a href="/iiser/pyq/${y1}/${key}">IAT ${y1} ${s.subject}</a>.</p>
<div class="scroll"><table class="chap"><thead><tr><th>Chapter</th><th class="r">Questions</th><th class="r">Per paper</th><th class="r">Papers</th></tr></thead><tbody>${rows}</tbody></table></div>`
    : ''
}`;
  }).join('\n');

  const title = `IAT syllabus ${BROCHURE.year} (and ${NEXT_IAT.year}): IISER Aptitude Test chapters for Biology, Chemistry, Maths, Physics | KiwiTeach`;
  const description = `The official IISER Aptitude Test (IAT) syllabus from the ${BROCHURE.year} brochure: every Biology, Chemistry, Mathematics and Physics chapter (Class 11–12, NCERT chapter names), with how many questions each chapter got in IAT ${span || 'past papers'}. No ${NEXT_IAT.year} syllabus yet.`;

  const body = `<h1>IISER IAT syllabus: Biology, Chemistry, Mathematics and Physics chapters</h1>
<div class="box"><p><strong>The IAT syllabus</strong> covers four subjects, <strong>Biology, Chemistry, Mathematics and Physics</strong>, at the Class 11 and 12 level, with ${BROCHURE.questionsPerSubject} questions from each in the paper. The ${escapeHtml(BROCHURE.title)} lists the chapters below; their names follow the NCERT Class 11 and 12 books. <strong>No IAT ${NEXT_IAT.year} syllabus has been published yet</strong> (checked ${IAT_CHECKED}), so this is the latest official syllabus.</p></div>
<p class="n">${escapeHtml(nextIatNote())}</p>
<p class="label">Jump to</p>
<div class="row">${IAT_SYLLABUS.map((s) => `<a class="chip" href="#${s.subject.toLowerCase()}">${s.subject}</a>`).join('')}<a class="chip" href="/iiser/exam-pattern">Exam pattern</a><a class="chip" href="/iiser/pyq">Past papers</a></div>
<p>Chapter lists are the brochure's headings; the topics under each heading are in the brochure itself. Question counts come from our copies of the IAT papers${span ? ` ${span}` : ''} (we have no 2020 paper); each question is tagged with one chapter by KiwiTeach, using our own chapter names, which can differ from the brochure's.</p>
${sections}
`;
  return iiserShell({
    path: '/iiser/syllabus',
    crumb: 'Syllabus',
    title,
    description,
    body,
    faqs: SYLLABUS_FAQS,
  });
}
