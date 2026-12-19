/**
 * NEET guide pages, each built on our counts from the past papers and on official sources:
 *   /neet/best-books              the NCERT books, and how many NEET questions come from each
 *   /neet/preparation-strategy    what carries the marks, and a plan to the exam
 * The exam-centre and courses guides are in this file too (official facts only).
 */
import { shell } from './neet-data-pages';
import { mostRepeated } from './neet-ncert-sections';
import { type ChapterYear, chapterList } from './pyq-chapter-page';
import { escapeHtml } from './pyq-page';
import { PATTERN } from './pyq-pattern-page';

const NCERT_BOOKS = 'https://ncert.nic.in/textbook.php';
const NCERT_EXEMPLAR = 'https://ncert.nic.in/exemplar-problems.php';
const NTA_NEET_PAGE = 'https://nta.gov.in/exams/neet/';

type Chapter = ReturnType<typeof chapterList>[number];

const SUBJECTS = [
  { name: 'Physics', keys: ['physics'], books: 'Physics Part I and Part II' },
  { name: 'Chemistry', keys: ['chemistry'], books: 'Chemistry Part I and Part II' },
  { name: 'Biology', keys: ['botany', 'zoology'], books: 'Biology' },
];

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function counts(index: ChapterYear[]) {
  const chapters = chapterList(index);
  const papers = new Set(index.map((r) => `${r.year}/${r.session ?? 'main'}`)).size || 1;
  const years = [...new Set(index.map((r) => r.year))].sort((a, b) => a - b);
  const total = chapters.reduce((n, c) => n + c.total, 0);
  const of = (keys: string[], cls?: number) =>
    chapters
      .filter((c) => keys.includes(c.subject) && (cls === undefined || c.cls === cls))
      .reduce((n, c) => n + c.total, 0);
  return { chapters, papers, years, total, of };
}

const chapterLink = (c: Chapter) =>
  `<a href="/neet/pyq/${c.subject}/${c.slug}">${escapeHtml(c.name)}</a>`;

/** /neet/best-books: the NCERT books, with how many NEET questions came from each. */
export function bestBooksPage(opts: { index: ChapterYear[] }): string {
  const { chapters, papers, years, total, of } = counts(opts.index);
  const y0 = years[0] ?? 2012;
  const y1 = years[years.length - 1] ?? 2026;
  const rows = SUBJECTS.flatMap((s) =>
    [11, 12].map((cls) => {
      const n = of(s.keys, cls);
      const top = chapters
        .filter((c) => s.keys.includes(c.subject) && c.cls === cls)
        .slice(0, 3)
        .map(chapterLink)
        .join(', ');
      return `<tr><td>NCERT ${escapeHtml(s.books)}, Class ${cls}</td><td>${n}</td><td>${pct(n, total)}%</td><td>${top}</td></tr>`;
    }),
  ).join('');
  const c12 = SUBJECTS.reduce((n, s) => n + of(s.keys, 12), 0);
  const main = `<h1>Best books for NEET: the NCERT books, and how many questions come from each</h1>
<div class="box"><p>NEET (UG) is set from the syllabus notified by the National Medical Commission, and every unit of it is taught in the <strong>NCERT Class 11 and 12 books</strong> for Physics, Chemistry and Biology. We traced all ${total} in-syllabus questions of the ${papers} NEET papers from ${y0} to ${y1} to the NCERT chapter they test: <strong>Class 12 books gave ${pct(c12, total)}%</strong> of them and Class 11 books ${100 - pct(c12, total)}%. NCERT's books are free to read and download on <a href="${NCERT_BOOKS}" rel="nofollow">ncert.nic.in</a>.</p></div>
<h2>Questions from each NCERT book, NEET ${y0}–${y1}</h2>
<div class="scroll"><table class="chap"><thead><tr><th>Book</th><th>Questions</th><th>Share</th><th>Chapters asked most</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="n">Counted over all ${papers} papers; questions from chapters removed from the syllabus are left out (see the <a href="/neet/deleted-syllabus">deleted syllabus</a>).</p>
<h2>How to use the books</h2>
<ol>
<li><strong>Read the NCERT chapter first.</strong> Biology questions often follow the book's own lines and figures, so read the text, the tables and the labelled diagrams, not only a summary.</li>
<li><strong>Then do the chapter's past questions.</strong> Every chapter page lists all its NEET questions since ${y0} with answers, and shows which <a href="/neet/most-repeated-topics">NCERT sections</a> they came from.</li>
<li><strong>Practise numericals beyond the book's examples.</strong> For Physics and physical Chemistry, NCERT also publishes <a href="${NCERT_EXEMPLAR}" rel="nofollow">Exemplar Problems</a> books with harder questions on the same chapters.</li>
<li><strong>Test yourself under time.</strong> Take a <a href="/neet/mock-tests#neet-tests">chapter test</a> when a chapter is done, a subject test every week or two, and a <a href="/neet/mock-tests">full mock</a> in the last months.</li>
</ol>
<h2>Do I need other books?</h2>
<p>Many students add a question bank for practice. Before buying one, check that it follows the current syllabus (some chapters were <a href="/neet/deleted-syllabus">removed in 2024</a>), and use it after the NCERT chapter, not instead of it. Past papers are the best practice set, because they show exactly how NEET asks: KiwiTeach has <a href="/neet/pyq">every paper from ${y0} to ${y1}</a> free as timed tests.</p>`;
  return shell({
    path: '/neet/best-books',
    crumb: 'Best books',
    title: `Best books for NEET ${y1 + 1}: NCERT books and how many questions come from each | KiwiTeach`,
    description: `Which books NEET is set from: the NCERT Class 11 and 12 Physics, Chemistry and Biology books, with how many of the NEET ${y0}–${y1} questions came from each book and chapter, and how to use them.`,
    main,
    faqs: [
      {
        q: 'Is NCERT enough for NEET?',
        a: `For the syllabus, yes: every unit of the NMC syllabus is in the NCERT books, and we traced all ${total} in-syllabus NEET questions of ${y0}–${y1} to an NCERT chapter. For practice, add past papers and timed tests.`,
      },
      {
        q: 'Which class is more important for NEET, 11 or 12?',
        a: `Both. Over ${y0}–${y1}, Class 12 chapters gave ${pct(c12, total)}% of the questions and Class 11 chapters ${100 - pct(c12, total)}%.`,
      },
      {
        q: 'Where can I download NCERT books for free?',
        a: 'On NCERT’s own website, ncert.nic.in, under Textbooks; the Exemplar Problems books are there too.',
      },
    ],
  });
}

/** /neet/preparation-strategy: what carries the marks, and a plan to the exam. */
export function preparationPage(opts: { index: ChapterYear[] }): string {
  const { chapters, papers, years, total, of } = counts(opts.index);
  const y0 = years[0] ?? 2012;
  const y1 = years[years.length - 1] ?? 2026;
  const ranked = [...chapters].sort((a, b) => b.total - a.total);
  const cover = (k: number) =>
    pct(
      ranked.slice(0, k).reduce((n, c) => n + c.total, 0),
      total,
    );
  const chaptersNeeded = (share: number) => {
    let sum = 0;
    for (let i = 0; i < ranked.length; i++) {
      sum += ranked[i]?.total ?? 0;
      if (sum / total >= share) return i + 1;
    }
    return ranked.length;
  };
  const half = chaptersNeeded(0.5);
  const top10 = ranked.slice(0, 10);
  const repeated = mostRepeated(['physics/', 'chemistry/', 'botany/', 'zoology/'], 5);
  const subjects = SUBJECTS.map((s) => {
    const n = of(s.keys);
    const c12 = of(s.keys, 12);
    return `<tr><td>${s.name}</td><td>${s.name === 'Biology' ? 90 : 45}</td><td>${s.name === 'Biology' ? 360 : 180}</td><td>${pct(c12, n)}%</td></tr>`;
  }).join('');
  const main = `<h1>NEET preparation strategy: what carries the marks, and a plan to the exam</h1>
<div class="box"><p>NEET (UG) has ${PATTERN.subjects.reduce((n, s) => n + s.questions, 0)} questions: Physics 45, Chemistry 45 and Biology 90, so <strong>Biology is half the paper</strong>. Marks are not spread evenly over chapters either: in the ${papers} NEET papers from ${y0} to ${y1}, <strong>${half} of the ${ranked.length} chapters gave half of all questions</strong>, and the 10 most-asked chapters alone gave ${cover(10)}%. A good plan covers the whole NCERT syllabus but spends time where the questions are, and practises under exam conditions.</p></div>
<p class="n">NTA's usual schedule puts the exam on the first Sunday of May; the NEET (UG) 2027 date is not notified yet (<a href="/neet/exam-date">exam date status</a>). Counts are from all ${papers} NEET papers ${y0}–${y1}, chapters of the current syllabus only.</p>
<h2>Where the marks are</h2>
<table class="chap"><thead><tr><th>Subject</th><th>Questions</th><th>Marks</th><th>From Class 12 chapters</th></tr></thead><tbody>${subjects}</tbody></table>
<h3>The 10 chapters asked most, ${y0}–${y1}</h3>
<table class="chap"><thead><tr><th>Chapter</th><th>Subject</th><th>Class</th><th>Questions</th></tr></thead><tbody>${top10
    .map(
      (c) =>
        `<tr><td>${chapterLink(c)}</td><td>${c.subject.charAt(0).toUpperCase() + c.subject.slice(1)}</td><td>${c.cls}</td><td>${c.total}</td></tr>`,
    )
    .join('')}</tbody></table>
<p>Every chapter is in the <a href="/neet/chapter-weightage">chapter-wise weightage</a>, with its trend over the years.</p>
<h2>A plan in three stages</h2>
<h3>1. Learn every chapter (until about two months before the exam)</h3>
<ul>
<li>Go chapter by chapter through the <a href="/neet/syllabus">syllabus</a>, reading the NCERT book first (<a href="/neet/best-books">which books</a>).</li>
<li>After each chapter, do its NEET past questions on its chapter page, then take its <a href="/neet/mock-tests#neet-tests">chapter test</a>: a minute a question, +4 / −1.</li>
<li>Give the high-weight chapters above extra time, but don't skip low-weight ones: together they still carry many questions.</li>
<li>Keep a list of every question you got wrong, with the NCERT line or idea it tests.</li>
</ul>
<h3>2. Practise under exam conditions (the last two months)</h3>
<ul>
<li>Take a <a href="/neet/mock-tests#neet-tests">subject test</a> (45 questions, 45 minutes) for your weakest subject each week.</li>
<li>Take a <a href="/neet/mock-tests">full mock</a> or a full <a href="/neet/pyq">past paper</a> once a week: 180 questions in 3 hours, at 2 pm, the exam's time.</li>
<li>After each test, spend as long reviewing as you spent writing it: read every explanation, including for questions you got right by guessing.</li>
</ul>
<h3>3. Revise (the last two to three weeks)</h3>
<ul>
<li>Revise the <a href="/neet/most-repeated-topics">most repeated NCERT sections</a>: ${repeated
    .slice(0, 3)
    .map((s) => `${escapeHtml(s.section)} ${escapeHtml(s.title)}`)
    .join('; ')} and others come back almost every year.</li>
<li>Go through your list of wrong answers, and the NCERT diagrams (<a href="/neet/biology-diagram-questions">biology diagram questions</a>).</li>
<li>Read the <a href="/neet/exam-day">exam-day rules</a>: timing, dress code and what to carry.</li>
</ul>
<h2>In the exam: negative marking</h2>
<p>With +4 for a right answer and −1 for a wrong one, a blind guess among four options gains about 0.25 marks on average, but ruling out one option raises that to about 0.67 and two options to 1.5. So answer when you can eliminate options, and leave a question only when you can't (<a href="/neet/exam-pattern">full marking scheme</a>).</p>`;
  return shell({
    path: '/neet/preparation-strategy',
    crumb: 'Preparation strategy',
    title: `NEET preparation strategy ${y1 + 1}: where the marks are, and a plan to the exam | KiwiTeach`,
    description: `How to prepare for NEET from the numbers: Biology is half the paper, ${half} of ${ranked.length} chapters gave half the questions in ${y0}–${y1}, the 10 most-asked chapters, and a three-stage plan with chapter tests, subject tests and full mocks.`,
    main,
    faqs: [
      {
        q: 'How should I start preparing for NEET?',
        a: 'Start with the NMC syllabus and the NCERT books, one chapter at a time. After each chapter, do its NEET past questions and a timed chapter test, and keep a list of what you got wrong.',
      },
      {
        q: 'Which chapters are most important for NEET?',
        a: `By questions asked in ${y0}–${y1}: ${top10
          .slice(0, 5)
          .map((c) => `${c.name} (${c.total})`)
          .join(', ')}.`,
      },
      {
        q: 'How many mock tests should I take before NEET?',
        a: 'There is no official number. A common approach is one full-length test a week in the last two months, reviewed in full, plus shorter subject tests for weak areas.',
      },
    ],
  });
}

export type GuideSource = { label: string; href: string; date: string };

/** The "Official sources" list of a guide page. */
export function sourceList(sources: GuideSource[], checked: string): string {
  return `<h2>Official sources</h2>
<ul>${sources.map((s) => `<li>${escapeHtml(s.label)}${s.date ? `, ${escapeHtml(s.date)}` : ''}: <a href="${s.href}" rel="nofollow">${escapeHtml(new URL(s.href).hostname)}</a></li>`).join('')}</ul>
<p class="n">Last checked ${escapeHtml(checked)}. Updates are posted on <a href="${NTA_NEET_PAGE}" rel="nofollow">NTA's NEET page</a> and <a href="${PATTERN.ntaSite}" rel="nofollow">neet.nta.nic.in</a>.</p>`;
}

const CHECKED = PATTERN.checked;
const BULLETIN: GuideSource = {
  label: 'NTA, Information Bulletin NEET (UG)-2026',
  href: PATTERN.bulletin,
  date: 'February 2026',
};

/** The 14 exam cities outside India in the NEET (UG) 2026 bulletin (Appendix V). */
export const CITIES_ABROAD = [
  'Abu Dhabi',
  'Bangkok',
  'Colombo',
  'Doha',
  'Dubai',
  'Kathmandu',
  'Kuala Lumpur',
  'Kuwait City',
  'Lagos',
  'Manama',
  'Muscat',
  'Riyadh',
  'Sharjah',
  'Singapore',
];

/** /neet/exam-centres: how exam cities are chosen and allotted, from NTA's documents. */
export function examCentresPage(): string {
  const sources: GuideSource[] = [
    BULLETIN,
    {
      label: 'NTA public notice on the advance city intimation slip, NEET (UG) 2026',
      href: 'https://nta.ac.in/Download/Notice/Notice_20260413003710.pdf',
      date: '12 April 2026',
    },
    {
      label: 'NTA press release on the conduct of NEET (UG) 2026',
      href: 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/05/20260502723960769.pdf',
      date: '2 May 2026',
    },
    {
      label: 'NTA press release cancelling the NEET (UG) 2026 exam of 3 May',
      href: 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/05/202605122066418251.pdf',
      date: '12 May 2026',
    },
    {
      label: 'NTA public notice on the NEET (UG) 2026 re-examination',
      href: 'https://nta.ac.in/Download/Notice/Notice_20260516152513.pdf',
      date: '15 May 2026',
    },
    {
      label: 'NTA public notice on the city intimation slip for the re-examination',
      href: 'https://nta.ac.in/Download/Notice/Notice_20260607161730.pdf',
      date: '7 June 2026',
    },
  ];
  const main = `<h1>NEET exam centres: how many cities, how they are chosen, and when you find out</h1>
<div class="box"><p><strong>For NEET (UG) 2026, NTA set the exam in 551 cities in India and 14 cities abroad, at over 5,432 centres</strong>, for about 22.79 lakh candidates (NTA press release, 2 May 2026); after the 3 May exam was cancelled, the re-examination of 21 June 2026 used the same 551 cities in India and 14 abroad. When you apply, you choose <strong>three exam cities in order of preference</strong>, from the state of your permanent or present address; NTA allots the city by computer, and may allot one outside your choices. Your city is shown on the <strong>city intimation slip</strong>, about three weeks before the exam, and the exact centre on the <strong>admit card</strong>. The NEET (UG) 2027 city list will come with the 2027 bulletin, which is not out yet (checked ${CHECKED}).</p></div>
<h2>Choosing your exam city</h2>
<ul>
<li>The application form offers cities only in the <strong>state of your permanent address or present address</strong>, and you pick three in order of priority. Sometimes only one or two are offered, based on your address.</li>
<li>Cities are allotted by computer. NTA's bulletin says it may allot a city other than those you chose, and its decision is final.</li>
<li>The NEET (UG) 2026 bulletin (Appendix V) listed 552 cities in India and 14 abroad, each with a city code.</li>
</ul>
<h2>Exam cities outside India</h2>
<p>Candidates abroad could choose one of 14 cities in NEET (UG) 2026: ${CITIES_ABROAD.join(', ')}.</p>
<h2>When you learn your city and centre</h2>
<table class="chap"><thead><tr><th>Step</th><th>NEET (UG) 2026</th></tr></thead><tbody>
<tr><td>City intimation slip (your city only)</td><td>Released with NTA's notice of 12 April 2026</td></tr>
<tr><td>Admit card (city, centre, reporting time)</td><td>Released on 26 April 2026, to download from neet.nta.nic.in; it is not sent by post</td></tr>
<tr><td>Exam</td><td>3 May 2026, 2:00 pm to 5:00 pm (later cancelled; re-examination on 21 June 2026)</td></tr>
</tbody></table>
<h3>The 2026 re-examination</h3>
<p>NTA cancelled the exam of 3 May 2026 (press release of 12 May 2026) and held a re-examination on 21 June 2026 (public notice of 15 May 2026). Between 15 and 21 May 2026 candidates could update their present address and choose two cities again; the city intimation slip came on 7 June 2026, again for 551 cities in India and 14 abroad. More on the <a href="/neet/2026-re-exam">2026 re-exam page</a>.</p>
<h2>Before exam day</h2>
<ul>
<li>Visit your centre a day before if you can, to know the route and travel time.</li>
<li>Check the reporting time and the documents to carry on your admit card, and read the <a href="/neet/exam-day">exam-day rules</a>.</li>
</ul>
${sourceList(sources, CHECKED)}`;
  return shell({
    path: '/neet/exam-centres',
    crumb: 'Exam centres',
    title: 'NEET exam centres and cities: how many, how to choose, cities abroad | KiwiTeach',
    description:
      'NEET (UG) exam cities from NTA’s documents: 551 cities in India and 14 abroad in 2026, at over 5,432 centres; choose three cities from the state of your permanent or present address; city slip and admit card dates; the 14 cities outside India.',
    main,
    faqs: [
      {
        q: 'How many exam centres does NEET have?',
        a: 'For NEET (UG) 2026, NTA set the exam in 551 cities in India and 14 abroad, at over 5,432 centres (NTA press release, 2 May 2026); the re-examination of 21 June 2026 used the same cities.',
      },
      {
        q: 'Can I choose my NEET exam centre?',
        a: 'You choose three exam cities in order of preference, from the state of your permanent or present address. NTA allots the city and the centre; you cannot choose the centre itself.',
      },
      {
        q: 'Can I write NEET outside India?',
        a: `Yes. NEET (UG) 2026 had 14 cities abroad: ${CITIES_ABROAD.join(', ')}.`,
      },
      {
        q: 'When is the NEET 2027 exam city slip released?',
        a: `Not announced yet (checked ${CHECKED}). In 2026 the city slip came about three weeks before the exam and the admit card about a week before it.`,
      },
    ],
  });
}

/** /neet/courses-after-neet: which admissions use NEET (UG), from official documents. */
export function coursesPage(): string {
  const sources: GuideSource[] = [
    BULLETIN,
    {
      label: 'PIB (Ministry of Health and Family Welfare), medical colleges and MBBS seats',
      href: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2296130&reg=22&lang=1',
      date: '7 August 2026',
    },
    {
      label:
        'Veterinary Council of India, Information Bulletin for the 15% All India Quota, 2026-27',
      href: 'https://vci.dahd.gov.in/sites/default/files/News%20update/CompositIBAY2026-27.pdf',
      date: '2026',
    },
    { label: 'Medical Counselling Committee (MCC)', href: 'https://mcc.nic.in/', date: '' },
    {
      label: 'AYUSH Admissions Central Counselling Committee (AACCC)',
      href: 'https://aaccc.gov.in/',
      date: '',
    },
  ];
  const row = (course: string, what: string, how: string) =>
    `<tr><td><strong>${course}</strong></td><td>${what}</td><td>${how}</td></tr>`;
  const main = `<h1>Courses after NEET: which admissions use the NEET (UG) score</h1>
<div class="box"><p>NEET (UG) is the entrance exam for <strong>MBBS, BDS, BAMS, BUMS, BSMS and BHMS</strong> in India, under the NMC Act 2019, the Dentists Act 1948, the NCISM Act 2020 and the NCH Act 2020. Its result is also used for <strong>B.Sc. (Hons) Nursing</strong> at some central institutes and for Military Nursing Service, for the <strong>15% All India Quota of BVSc &amp; AH</strong> (veterinary), and Indian citizens and OCI cardholders who want to <strong>study medicine abroad</strong> must also qualify NEET (UG). India has 846 medical colleges with 1,39,864 MBBS seats (PIB, 7 August 2026).</p></div>
<h2>Courses and who admits through NEET</h2>
<div class="scroll"><table class="chap"><thead><tr><th>Course</th><th>What it is</th><th>Admission through NEET (UG)</th></tr></thead><tbody>
${row('MBBS', 'Bachelor of Medicine and Bachelor of Surgery', 'MCC counsels the 15% All India Quota of government seats, all seats of AIIMS, JIPMER, BHU, AMU, DU, IP University, ESIC and deemed universities (including their NRI seats), and registration for AFMC. States counsel their own 85% quota and private colleges. AIIMS and JIPMER have admitted through NEET since 2020.')}
${row('BDS', 'Bachelor of Dental Surgery', 'The same counselling as MBBS: MCC for the All India Quota, central and deemed institutions; states for the rest.')}
${row('BAMS, BUMS, BSMS', 'Ayurveda, Unani and Siddha medicine', 'AACCC counsels the All India Quota and government, aided, central university, national institute and deemed university seats; states counsel the rest.')}
${row('BHMS', 'Homoeopathic medicine', 'As above, through AACCC and the states.')}
${row('B.Sc. (Hons) Nursing', 'Nursing degree', 'MCC counsels all B.Sc. Nursing seats of selected central institutes, using NEET (UG). Military Nursing Service needs NEET. Other nursing colleges admit through the university or state entrance test their state uses.')}
${row('BVSc &amp; AH', 'Veterinary science and animal husbandry', 'The Veterinary Council of India fills its 15% All India Quota from the NEET (UG) merit list: 858 seats in 2026-27. The other seats go through state or university admissions.')}
${row('Medicine abroad', 'MBBS or equivalent outside India', 'Indian citizens and OCI cardholders who want to study undergraduate medicine at a foreign institute must qualify NEET (UG), as the NEET bulletin states.')}
</tbody></table></div>
<h2>Who counsels what</h2>
<ul>
<li><a href="https://mcc.nic.in/" rel="nofollow">Medical Counselling Committee (MCC)</a>, under the Directorate General of Health Services: All India Quota MBBS and BDS, central institutions, deemed universities and some B.Sc. Nursing seats.</li>
<li><a href="https://aaccc.gov.in/" rel="nofollow">AACCC</a>, under the Ministry of Ayush: All India Quota and central seats for BAMS, BUMS, BSMS and BHMS.</li>
<li>State counselling authorities: the state quota of government colleges and private colleges in each state.</li>
</ul>
<p>To be eligible for counselling you must qualify NEET (UG), that is, score at or above your category's qualifying percentile (<a href="/neet/cutoff">NEET cutoff</a>), and meet the course's own rules (<a href="/neet/eligibility">eligibility</a>).</p>
${sourceList(sources, CHECKED)}`;
  return shell({
    path: '/neet/courses-after-neet',
    crumb: 'Courses after NEET',
    title: 'Courses after NEET: MBBS, BDS, AYUSH, nursing, veterinary and who admits | KiwiTeach',
    description:
      'Which courses use NEET (UG), from the NTA bulletin and official sources: MBBS, BDS, BAMS, BUMS, BSMS, BHMS, B.Sc. Nursing at central institutes, the 15% veterinary quota (858 seats in 2026-27), and studying medicine abroad; who counsels each.',
    main,
    faqs: [
      {
        q: 'Which courses can I join with NEET?',
        a: 'MBBS, BDS, BAMS, BUMS, BSMS and BHMS; B.Sc. (Hons) Nursing at some central institutes; the 15% All India Quota of BVSc & AH; and NEET is required to study medicine abroad.',
      },
      {
        q: 'How many MBBS seats are there in India?',
        a: '1,39,864 MBBS seats in 846 medical colleges, according to the Ministry of Health and Family Welfare (PIB, 7 August 2026).',
      },
      {
        q: 'Is NEET required for B.Sc. Nursing?',
        a: 'For some seats. MCC fills the B.Sc. Nursing seats of selected central institutes through NEET (UG), and Military Nursing Service needs NEET; other colleges admit through their state or university entrance test.',
      },
      {
        q: 'Do I need NEET to study MBBS abroad?',
        a: 'Yes. The NEET (UG) bulletin says Indian citizens and OCI cardholders who want to study undergraduate medicine at a foreign institute must also qualify NEET (UG).',
      },
    ],
  });
}

/** The official sources and summary for /neet/deleted-syllabus. */
export const DELETED_SYLLABUS = {
  checked: CHECKED,
  summary:
    'For NEET (UG) 2024 the National Medical Commission’s Under Graduate Medical Education Board finalised a reduced syllabus (Public Notice U-14023/19/2023-UGMEB, 6 October 2023). NTA explained that topics no longer taught by school boards or no longer in the latest NCERT books were deleted, after NCERT had rationalised its textbooks for 2022-23. The 2025 and 2026 syllabi kept the same scope.',
  sources: [
    {
      label:
        'NMC (UGMEB) Public Notice U-14023/19/2023-UGMEB with the NEET (UG) 2024 syllabus, as published by NTA',
      href: 'https://nta.ac.in/Download/Notice/Notice_20231122154404.pdf',
      date: '6 October 2023',
    },
    {
      label: 'NTA, FAQs related to the syllabus of NEET (UG) 2024',
      href: 'https://nta.ac.in/Download/Notice/Notice_20231201161748.pdf',
      date: '1 December 2023',
    },
    {
      label: 'NCERT, list of rationalised content in textbooks for Class XI',
      href: 'https://ncert.nic.in/pdf/BookletClass11.pdf',
      date: 'May 2022',
    },
    {
      label: 'NCERT, list of rationalised content in textbooks for Class XII',
      href: 'https://ncert.nic.in/pdf/BookletClass12.pdf',
      date: 'May 2022',
    },
    {
      label: 'NMC (UGMEB) syllabus for NEET (UG) 2026, as published by NTA',
      href: 'https://nta.ac.in/Download/Notice/Notice_20260108180635.pdf',
      date: '22 December 2025',
    },
  ],
};
