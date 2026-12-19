/**
 * /iiser/exam-pattern: the IISER Aptitude Test as the IAT 2026 Information
 * Brochure sets it (questions, subjects, marking, duration, mode, language),
 * where IAT 2027 stands, and from our papers how many questions each subject
 * had every year (pyq-public.ts subjectCounts). Facts: @kiwiteach/shared/iat.
 */
import { BROCHURE, IAT_CHECKED, NEXT_IAT } from '@kiwiteach/shared/iat';
import { type Faq, iiserShell, nextIatNote } from './iiser-shell';
import { escapeHtml } from './pyq-page';

/** Questions of one subject in one paper (from our papers). */
export type SubjectCount = { year: number; sec: string; questions: number };

const B = BROCHURE;
export const IAT_TOTAL = B.questionsPerSubject * B.subjects.length;
export const IAT_MAX_MARKS = IAT_TOTAL * B.marks.correct;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export const PATTERN_FAQS: Faq[] = [
  {
    q: 'What are the total marks in IAT?',
    a: `${IAT_MAX_MARKS}. IAT ${B.year} had ${IAT_TOTAL} questions at ${B.marks.correct} marks each, and the rank list is made from the marks out of ${IAT_MAX_MARKS}.`,
  },
  {
    q: 'Is there negative marking in the IISER Aptitude Test?',
    a: `Yes. A correct answer gets +${B.marks.correct}, a wrong answer loses ${Math.abs(B.marks.wrong)} mark, and an unanswered question gets 0.`,
  },
  {
    q: 'How long is the IAT exam?',
    a: `${B.durationMinutes} minutes (3 hours) for all ${IAT_TOTAL} questions, in one sitting. IAT ${B.year} started at ${B.examTime}.`,
  },
  {
    q: 'Is IAT online or offline?',
    a: `Online: a computer-based test at exam centres across India. The question paper is in ${B.languages.join(' and ')}.`,
  },
  {
    q: 'Can I use a calculator in IAT?',
    a: `Not your own. IAT ${B.year} gave candidates ${B.calculator}; calculators, phones and smart watches are not allowed in the centre.`,
  },
  {
    q: `Has the IAT ${NEXT_IAT.year} pattern been announced?`,
    a: `Not in full. The admissions site says IAT ${NEXT_IAT.year} will be a computer-based test on ${NEXT_IAT.examDate} with ${NEXT_IAT.questions} questions in Biology, Chemistry, Mathematics and Physics; the rest of the pattern comes with the IAT ${NEXT_IAT.year} brochure, which is not out yet (checked ${IAT_CHECKED}).`,
  },
];

export function iiserPatternPage(opts: { counts: SubjectCount[] }): string {
  const years = [...new Set(opts.counts.map((c) => c.year))].sort((a, b) => a - b);
  const subjects = B.subjects as readonly string[];
  const cell = (year: number, subject: string) =>
    opts.counts
      .filter((c) => c.year === year && cap(c.sec) === subject)
      .reduce((n, c) => n + c.questions, 0);
  const history = years
    .map((y) => {
      const per = subjects.map((s) => cell(y, s));
      const total = per.reduce((n, x) => n + x, 0);
      return `<tr><td><a href="/iiser/pyq/${y}">IAT ${y}</a></td>${per
        .map(
          (n, i) =>
            `<td class="r"><a href="/iiser/pyq/${y}/${subjects[i]?.toLowerCase()}">${n}</a></td>`,
        )
        .join('')}<td class="r"><strong>${total}</strong></td></tr>`;
    })
    .join('');
  const same =
    years.length > 0 &&
    years.every((y) => subjects.every((s) => cell(y, s) === B.questionsPerSubject));
  const y0 = years[0];
  const y1 = years[years.length - 1];

  const title = `IAT exam pattern ${B.year}: ${IAT_TOTAL} questions, ${IAT_MAX_MARKS} marks, 3 hours, marking scheme | KiwiTeach`;
  const description = `IISER Aptitude Test (IAT) pattern from the official ${B.year} brochure: ${IAT_TOTAL} MCQs (${B.questionsPerSubject} each in Biology, Chemistry, Mathematics, Physics), ${IAT_MAX_MARKS} total marks, 180 minutes, +4 / −1, computer-based, English and Hindi. IAT ${NEXT_IAT.year} status and every past paper's subject split.`;

  const body = `<h1>IISER IAT exam pattern: ${IAT_TOTAL} questions, ${IAT_MAX_MARKS} marks, 3 hours</h1>
<div class="box"><p>The <strong>IISER Aptitude Test (IAT) ${B.year}</strong> had <strong>${IAT_TOTAL} multiple-choice questions</strong>, <strong>${B.questionsPerSubject} each in Biology, Chemistry, Mathematics and Physics</strong>, to be answered in <strong>${B.durationMinutes} minutes</strong>. Each question has one correct answer. A correct answer gets <strong>+${B.marks.correct}</strong>, a wrong one <strong>−${Math.abs(B.marks.wrong)}</strong> and an unanswered one 0, so the <strong>total is ${IAT_MAX_MARKS} marks</strong>. It is a computer-based test, in English and Hindi.</p></div>
<p class="n">Source: ${escapeHtml(B.title)}. ${escapeHtml(nextIatNote())}</p>
<h2>Questions and marks by subject</h2>
<table class="chap"><thead><tr><th>Subject</th><th class="r">Questions</th><th class="r">Marks</th></tr></thead><tbody>${subjects
    .map(
      (s) =>
        `<tr><td>${s}</td><td class="r">${B.questionsPerSubject}</td><td class="r">${B.questionsPerSubject * B.marks.correct}</td></tr>`,
    )
    .join(
      '',
    )}<tr><td><strong>Total</strong></td><td class="r"><strong>${IAT_TOTAL}</strong></td><td class="r"><strong>${IAT_MAX_MARKS}</strong></td></tr></tbody></table>
<h2>Marking scheme</h2>
<ul>
<li>Correct answer: <strong>+${B.marks.correct}</strong></li>
<li>Wrong answer: <strong>−${Math.abs(B.marks.wrong)}</strong></li>
<li>Not answered: <strong>${B.marks.unanswered}</strong></li>
</ul>
<p>The rank list is made from the total marks out of ${IAT_MAX_MARKS}. Not every candidate gets a rank: the rank cut-off is announced later, and a rank alone does not guarantee an IISER seat.</p>
<h2>Exam details, IAT ${B.year}</h2>
<table class="chap"><tbody>
<tr><td>Mode</td><td>${escapeHtml(B.mode)}, at centres across India</td></tr>
<tr><td>Duration</td><td>${B.durationMinutes} minutes (3 hours); ${escapeHtml(B.extraTime)}</td></tr>
<tr><td>Date and time</td><td>${B.examDate}, ${B.examTime}</td></tr>
<tr><td>Reporting</td><td>Report by ${B.reportBy}; no entry after ${B.lastEntry}</td></tr>
<tr><td>Language</td><td>${B.languages.join(' and ')}</td></tr>
<tr><td>Calculator</td><td>Do not bring one: there is ${escapeHtml(B.calculator)}</td></tr>
</tbody></table>
<h2>IAT ${NEXT_IAT.year}</h2>
<p>${escapeHtml(nextIatNote())} We will update this page from the IAT ${NEXT_IAT.year} brochure when it is published.</p>
<h2>Negative marking: when is a guess worth it?</h2>
<p>With +4 and −1, a blind guess among four options averages <strong>+0.25 marks</strong> (a 1 in 4 chance of +4, 3 in 4 of −1). Ruling out one option raises that to about <strong>+0.67</strong>, and ruling out two to <strong>+1.5</strong>. A pure guess barely pays; a guess after ruling out options usually does.</p>
<h2>Questions per subject in every IAT paper</h2>
<p>From our copies of the IAT papers${y0 ? ` ${y0}–${y1}` : ''} (we have no 2020 paper).${same ? ` Every paper had ${B.questionsPerSubject} questions in each of the four subjects.` : ''} Each number opens that year's questions in the subject.</p>
<div class="scroll"><table class="chap"><thead><tr><th>Paper</th>${subjects.map((s) => `<th class="r">${s}</th>`).join('')}<th class="r">Total</th></tr></thead><tbody>${history}</tbody></table></div>
<p>See the <a href="/iiser/syllabus">IAT syllabus</a> for the chapters these questions come from.</p>
`;
  return iiserShell({
    path: '/iiser/exam-pattern',
    crumb: 'Exam pattern',
    title,
    description,
    body,
    faqs: PATTERN_FAQS,
  });
}
