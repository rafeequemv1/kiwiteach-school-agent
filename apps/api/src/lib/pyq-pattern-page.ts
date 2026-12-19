/**
 * /neet/exam-pattern: the NEET (UG) paper as NTA's Information Bulletin for
 * 2026 sets it (pattern, marking, mode, duration, mediums), with what our past
 * papers show: which chapters carry the marks and how the paper has changed.
 * Recheck when NTA publishes the 2027 bulletin.
 */

import { DOC_CSS, DOCS, docFigure } from './neet-docs';
import { type ChapterYear, chapterList } from './pyq-chapter-page';
import { escapeHtml } from './pyq-page';
import { NEET_SUBJECTS, ORIGIN, pageShell } from './pyq-subject-page';

/** From the NEET (UG) 2026 Information Bulletin (NTA). */
export const PATTERN = {
  year: 2026,
  bulletin:
    'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602081576322299.pdf',
  ntaSite: 'https://neet.nta.nic.in/',
  examDate: '3 May 2026 (Sunday)',
  examTime: '2:00 pm to 5:00 pm IST',
  subjects: [
    { name: 'Physics', questions: 45, marks: 180 },
    { name: 'Chemistry', questions: 45, marks: 180 },
    { name: 'Biology (Botany and Zoology)', questions: 90, marks: 360 },
  ],
  mediums: [
    'English',
    'Hindi',
    'Assamese',
    'Bengali',
    'Gujarati',
    'Kannada',
    'Malayalam',
    'Marathi',
    'Odia',
    'Punjabi',
    'Tamil',
    'Telugu',
    'Urdu',
  ],
  checked: '19 December 2026',
};

/** One past paper: its year, session and question count (from our papers). */
export type PaperCount = { year: number; session: string; questions: number };

const SESSION: Record<string, string> = {
  main: '',
  're-exam': 're-exam',
  'phase-2': 'phase 2',
  'aipmt-mains': 'AIPMT Mains',
  'aipmt-prelims': 'AIPMT Preliminary',
};

export function patternPage(opts: { index: ChapterYear[]; papers: PaperCount[] }): string {
  const P = PATTERN;
  const total = P.subjects.reduce((n, s) => n + s.questions, 0);
  const marks = P.subjects.reduce((n, s) => n + s.marks, 0);
  const chapters = chapterList(opts.index);
  const top = (subjects: string[]) =>
    chapters
      .filter((c) => subjects.includes(c.subject))
      .slice(0, 3)
      .map((c) => `<a href="/neet/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a>`)
      .join(', ');
  const classShare = (subjects: string[]) => {
    const list = chapters.filter((c) => subjects.includes(c.subject));
    const all = list.reduce((n, c) => n + c.total, 0);
    const c12 = list.filter((c) => c.cls === 12).reduce((n, c) => n + c.total, 0);
    return all ? Math.round((c12 / all) * 100) : 0;
  };
  const papers = [...opts.papers].sort(
    (a, b) => a.year - b.year || a.session.localeCompare(b.session),
  );

  const url = `${ORIGIN}/neet/exam-pattern`;
  const pageTitle = `NEET exam pattern ${P.year}: ${total} questions, ${marks} marks, 3 hours, marking scheme | KiwiTeach`;
  const description = `NEET (UG) ${P.year} pattern from the NTA bulletin: ${total} compulsory MCQs (Physics 45, Chemistry 45, Biology 90), ${marks} marks, 180 minutes, +4 for a correct answer and −1 for a wrong one, pen and paper, 13 languages.`;
  const crumbs = [
    { name: 'Home', item: `${ORIGIN}/` },
    { name: 'NEET', item: `${ORIGIN}/neet` },
    { name: 'Exam pattern', item: url },
  ];
  const ld = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: pageTitle,
      description,
      inLanguage: 'en-IN',
      isPartOf: { '@id': `${ORIGIN}/#website` },
      publisher: { '@id': `${ORIGIN}/#organization` },
      citation: P.bulletin,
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
  ];

  const history = papers
    .map((p) => {
      const label = SESSION[p.session] ?? p.session;
      return `<tr><td><a href="/neet/pyq/${p.year}">${p.year}</a>${label ? ` <span class="n">${escapeHtml(label)}</span>` : ''}</td><td>${p.questions}</td></tr>`;
    })
    .join('');

  const main = `<h1>NEET exam pattern ${P.year}: ${total} questions, ${marks} marks, 3 hours</h1>
<div class="box"><p><strong>NEET (UG) ${P.year}</strong> has <strong>${total} compulsory multiple-choice questions</strong> to be answered in <strong>180 minutes</strong>: Physics 45, Chemistry 45 and Biology 90 (Botany and Zoology). Each question has four options with one correct or best answer. A correct answer gets <strong>+4</strong>, a wrong one <strong>−1</strong>, and an unanswered one 0, for a maximum of ${marks} marks. It is a pen-and-paper exam in one shift, in 13 languages.</p></div>
<p class="n">Source: NTA, Information Bulletin NEET (UG)-${P.year}. The 2027 pattern has not been announced yet (checked ${P.checked}).</p>
<h2>Questions and marks by subject</h2>
<table class="chap"><thead><tr><th>Subject</th><th>Questions</th><th>Marks</th></tr></thead><tbody>${P.subjects
    .map((s) => `<tr><td>${escapeHtml(s.name)}</td><td>${s.questions}</td><td>${s.marks}</td></tr>`)
    .join(
      '',
    )}<tr><td><strong>Total</strong></td><td><strong>${total}</strong></td><td><strong>${marks}</strong></td></tr></tbody></table>
${docFigure(DOCS.pattern)}
<h2>Marking scheme</h2>
<ul>
<li>Correct or most appropriate answer: <strong>+4</strong></li>
<li>Wrong answer: <strong>−1</strong></li>
<li>Not answered: <strong>0</strong></li>
</ul>
<p>If a question turns out to have more than one correct option, +4 goes to everyone who marked any correct option. If all options are correct, +4 goes to everyone who answered it. If no option is correct, or the question is wrong or dropped, every candidate gets +4, answered or not.</p>
<h2>Exam details, ${P.year}</h2>
<table class="chap"><tbody>
<tr><td>Mode</td><td>Pen and paper (OMR), one day, one shift</td></tr>
<tr><td>Duration</td><td>3 hours (180 minutes); one hour more for PwD/PwBD candidates with a physical limitation to write, with or without a scribe</td></tr>
<tr><td>Date and time</td><td>${P.examDate}, ${P.examTime}</td></tr>
<tr><td>Languages</td><td>${P.mediums.join(', ')}. Hindi gives an English–Hindi booklet; a regional language gives English plus that language. The English version is final.</td></tr>
</tbody></table>
<h2>Negative marking: when is a guess worth it?</h2>
<p>With +4 and −1, a blind guess among four options averages <strong>+0.25 marks</strong> (a 1 in 4 chance of +4, 3 in 4 of −1). Ruling out one option raises that to about <strong>+0.67</strong>, and ruling out two to <strong>+1.5</strong>. So a pure guess barely pays, but a guess after eliminating options usually does.</p>
<h2>Which chapters carry the marks</h2>
<p>From every NEET paper we have, the most-asked chapters are: Physics ${top(['physics'])}; Chemistry ${top(['chemistry'])}; Biology ${top(['botany', 'zoology'])}. Class 12 chapters carry about ${classShare(['physics'])}% of Physics questions, ${classShare(['chemistry'])}% of Chemistry and ${classShare(['botany', 'zoology'])}% of Biology. See the <a href="/neet/chapter-weightage">chapter-wise weightage</a> and the <a href="/neet/syllabus">syllabus by unit</a>.</p>
<h2>How the paper has changed</h2>
<p>Questions in each paper, from our copies of the papers. The 2021–2024 papers had 200 questions with Botany and Zoology as separate sections and a choice of questions in each section, so candidates still answered 180; since 2025 all 180 questions are compulsory.</p>
<table class="chap"><thead><tr><th>Paper</th><th>Questions</th></tr></thead><tbody>${history}</tbody></table>
<h2>Questions</h2>
<h3>Is there negative marking in NEET?</h3>
<p>Yes: −1 for every wrong answer, +4 for every correct one, and 0 for a question left blank.</p>
<h3>How many questions must be answered in NEET ${P.year}?</h3>
<p>All ${total}. There are no optional questions in the ${P.year} pattern.</p>
<h3>Has the NEET 2027 pattern changed?</h3>
<p>Not announced yet (checked ${P.checked}). NTA sets it in the information bulletin for each year; we will update this page when the 2027 bulletin is out.</p>
<h2>Official source</h2>
<p>NTA, <a href="${P.bulletin}" rel="nofollow">Information Bulletin NEET (UG)-${P.year}</a> (pattern, marking, mode, duration and medium). Updates are on <a href="${P.ntaSite}" rel="nofollow">neet.nta.nic.in</a>. Last checked ${P.checked}.</p>
<p>Related: <a href="/neet/eligibility">who can sit NEET</a> and <a href="/neet/exam-day">exam-day rules</a>.</p>
<p style="margin-top:24px"><a class="cta" href="/neet/pyq">Try a real NEET paper as a timed test →</a></p>
<style>${DOC_CSS}.box{background:#f4f4f5;border-radius:12px;padding:4px 16px;margin:8px 0 12px}.n{color:#71717a;font-size:.86rem}</style>
`;
  return pageShell({
    title: pageTitle,
    description,
    url,
    crumbs,
    ld,
    nav: NEET_SUBJECTS,
    main,
    alternates: { en: url, hi: `${ORIGIN}/hi/neet/exam-pattern` },
  });
}
