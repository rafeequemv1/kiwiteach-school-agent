/**
 * The IAT admission-cycle pages (/iiser/exam-date, /registration, /admit-card,
 * /answer-key, /result, /counselling, /seats, /cutoff) and the institute pages
 * (/iiser/institutes and /iiser/institutes/<name>).
 *
 * Every fact comes from an official source linked beside it: the IAT 2026 and
 * 2025 Information Brochures, the admissions site's FAQ, notices and closing-rank
 * tables (read through Internet Archive copies, since the live site has moved to
 * the 2027 cycle), the institutes' own fee notices and PIB. Anything those sources
 * do not give is said to be not published, never estimated. Research notes:
 * docs/iiser-official-facts.md in the planning folder. When the IAT 2027 brochure
 * and notices appear, update these values and CHECKED.
 */
import { IAT_CHECKED, NEXT_IAT } from '@kiwiteach/shared/iat';
import { type Faq, iiserShell } from './iiser-shell';
import { escapeHtml } from './pyq-page';

const CHECKED = IAT_CHECKED;
const AR = 'https://web.archive.org/web';

/** Official sources, by short name. */
export const SRC = {
  ib2026: `${AR}/20260307033514/https://iiseradmission.in/assets/pdfs/IB_IAT_2026_ENG.pdf`,
  ib2025: `${AR}/20250411205212/https://www.iiseradmission.in/assets/pdfs/English-IB-2025.pdf`,
  faq2026: `${AR}/20260210170053/https://www.iiseradmission.in/pages/faq.html`,
  closing2026: `${AR}/20261024123545/https://www.iiseradmission.in/pages/closing_ranks.html`,
  closing2025: `${AR}/20250721142241/https://iiseradmission.in/Closing_Rank/closing-ranks.html`,
  hallTicketDay: `${AR}/20260607100411/https://www.iiseradmission.in/pages/home.html`,
  key2026: `${AR}/20260607110649/https://www.iiseradmission.in/assets/pdfs/English-Key_IAT-2026.pdf`,
  result2026: `${AR}/20260629144638/https://iiseradmission.in/pages/home.html`,
  counselling2026: `${AR}/20260707062900/https://www.iiseradmission.in/pages/home.html`,
  round1: `${AR}/20260726084537/https://www.iiseradmission.in/pages/home.html`,
  round2: `${AR}/20260810050113/https://www.iiseradmission.in/pages/home.html`,
  round3: `${AR}/20260818081313/https://iiseradmission.in/pages/home.html`,
  withdrawal2026: `${AR}/20260914053413/https://www.iiseradmission.in/pages/home.html`,
  manual2026: `${AR}/20260726084545/https://www.iiseradmission.in/assets/pdfs/User%20Manual.pdf`,
  hallTicket2025: `${AR}/20250524204312/https://iiseradmission.in/`,
  objection2025: `${AR}/20250603144032/https://iiseradmission.in/`,
  result2025: `${AR}/20250625071831/https://www.iiseradmission.in/examination/result.html`,
  rounds2025: `${AR}/20250917194025/https://www.iiseradmission.in/`,
  live: 'https://www.iiseradmission.in/',
  seat2027: 'https://www.iiseradmission.in/seat',
  inspire: 'https://www.online-inspire.gov.in/Content/SHEFAQs.pdf',
} as const;

const a = (href: string, text: string) =>
  `<a href="${href}" rel="nofollow">${escapeHtml(text)}</a>`;
const sources = (list: [string, string][]) =>
  `<h2>Sources</h2><ul>${list.map(([href, text]) => `<li>${a(href, text)}</li>`).join('')}</ul><p class="n">Facts checked ${CHECKED}. The admissions site has moved to the IAT ${NEXT_IAT.year} cycle, so IAT 2026 documents are linked through their Internet Archive copies.</p>`;
const nextNote = () =>
  `<div class="box"><p><strong>IAT ${NEXT_IAT.year}:</strong> the admissions site says IAT ${NEXT_IAT.year} is a computer-based test on ${NEXT_IAT.examDate}, with ${NEXT_IAT.questions} questions in Biology, Chemistry, Mathematics and Physics, organised by ${NEXT_IAT.organiser}. Its brochure and dates are not out yet (checked ${CHECKED}); this page gives the IAT 2026 schedule from the official documents, which is the best guide to how the ${NEXT_IAT.year} cycle will run.</p></div>`;
const table = (head: string[], rows: string[][], right = new Set<number>()) =>
  `<div class="scroll"><table class="chap"><thead><tr>${head.map((h, i) => `<th${right.has(i) ? ' class="r"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr>${r.map((c, i) => `<td${right.has(i) ? ' class="r"' : ''}>${c}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></div>`;
const n = (x: number) => x.toLocaleString('en-IN');

/** IAT 2026, from the brochure's dates table and the admissions site's notices. */
export const TIMELINE_2026: { event: string; when: string; src: string }[] = [
  { event: 'Online application opens', when: '5 March 2026', src: SRC.ib2026 },
  { event: 'Online application closes', when: '13 April 2026', src: SRC.ib2026 },
  { event: 'Corrections in application forms', when: '16–18 April 2026', src: SRC.ib2026 },
  { event: 'Hall ticket (admit card) released', when: '24 May 2026', src: SRC.ib2026 },
  { event: 'IAT 2026 exam', when: 'Sunday, 7 June 2026, 9:00 am to 12:00 noon', src: SRC.ib2026 },
  { event: 'Provisional answer key', when: '7 June 2026', src: SRC.key2026 },
  { event: 'Candidate response sheet uploaded', when: '9 June 2026', src: SRC.ib2026 },
  { event: 'Window for objections to the key', when: '9–13 June 2026', src: SRC.ib2026 },
  { event: 'Selective document upload', when: '13–21 June 2026', src: SRC.ib2026 },
  {
    event: 'Final answer key and result',
    when: 'Online by 29 June 2026 (exact date not published)',
    src: SRC.result2026,
  },
  {
    event: 'Counselling registration (preference form)',
    when: '2–9 July 2026, 5 pm',
    src: SRC.counselling2026,
  },
  { event: 'Counselling round 1', when: '24–28 July 2026, 5 pm', src: SRC.round1 },
  { event: 'Counselling round 2', when: '1–5 August 2026, 5 pm', src: SRC.round2 },
  { event: 'Counselling round 3', when: '10–13 August 2026, 5 pm', src: SRC.round3 },
  { event: 'Final withdrawal closes', when: '14 September 2026, 5 pm', src: SRC.withdrawal2026 },
];

const timelineTable = (only?: (e: string) => boolean) =>
  table(
    ['Stage', 'IAT 2026'],
    TIMELINE_2026.filter((t) => !only || only(t.event)).map((t) => [
      escapeHtml(t.event),
      `${escapeHtml(t.when)} <span class="n">(${a(t.src, 'source')})</span>`,
    ]),
  );

/** Seats per programme, IAT 2026 brochure section 15 and IAT 2025 brochure section 14. */
export type Programme = {
  key: string;
  iiser: string;
  name: string;
  seats2026: number;
  /** Round 1 closing ranks 2026, overall ranks: UR, EWS, OBC-NCL, SC, ST. */
  round1: [number, number, number, number, number];
  /** The latest round that published a rank for each of UR, EWS, OBC-NCL, SC, ST: [rank, round]. */
  last: [[number, number], [number, number], [number, number], [number, number], [number, number]];
};

export const PROGRAMMES: Programme[] = [
  {
    key: 'berhampur',
    iiser: 'Berhampur',
    name: 'BS-MS',
    seats2026: 300,
    round1: [2474, 10214, 8531, 16388, 28693],
    last: [
      [5433, 9],
      [15796, 9],
      [14671, 9],
      [24962, 9],
      [45107, 9],
    ],
  },
  {
    key: 'bhopal',
    iiser: 'Bhopal',
    name: 'BS-MS',
    seats2026: 300,
    round1: [1482, 6515, 5941, 12646, 19678],
    last: [
      [3433, 6],
      [9395, 6],
      [10901, 6],
      [18388, 5],
      [33354, 5],
    ],
  },
  {
    key: 'kolkata',
    iiser: 'Kolkata',
    name: 'BS-MS',
    seats2026: 280,
    round1: [720, 5038, 3464, 9065, 15599],
    last: [
      [2357, 5],
      [8994, 5],
      [8417, 5],
      [14721, 5],
      [33713, 5],
    ],
  },
  {
    key: 'kolkata',
    iiser: 'Kolkata',
    name: 'BS-MS in Computational and Data Sciences',
    seats2026: 30,
    round1: [443, 3297, 2304, 5540, 20000],
    last: [
      [1399, 5],
      [6341, 5],
      [6484, 5],
      [12715, 3],
      [43071, 4],
    ],
  },
  {
    key: 'mohali',
    iiser: 'Mohali',
    name: 'BS-MS',
    seats2026: 275,
    round1: [1225, 5768, 5214, 11775, 18472],
    last: [
      [2698, 5],
      [9628, 5],
      [9447, 5],
      [16483, 3],
      [28540, 3],
    ],
  },
  {
    key: 'pune',
    iiser: 'Pune',
    name: 'BS-MS',
    seats2026: 288,
    round1: [263, 2128, 1524, 5080, 7353],
    last: [
      [809, 3],
      [4299, 2],
      [3371, 3],
      [9777, 3],
      [15951, 2],
    ],
  },
  {
    key: 'thiruvananthapuram',
    iiser: 'Thiruvananthapuram',
    name: 'BS-MS',
    seats2026: 320,
    round1: [1795, 8305, 6449, 14743, 25272],
    last: [
      [3940, 7],
      [12510, 7],
      [10725, 7],
      [21006, 7],
      [37104, 7],
    ],
  },
  {
    key: 'tirupati',
    iiser: 'Tirupati',
    name: 'BS-MS',
    seats2026: 250,
    round1: [2122, 9111, 7443, 15736, 27191],
    last: [
      [4699, 7],
      [14363, 7],
      [12721, 7],
      [23710, 7],
      [42443, 7],
    ],
  },
  {
    key: 'bhopal',
    iiser: 'Bhopal',
    name: 'B.Tech. Chemical Engineering',
    seats2026: 40,
    round1: [1633, 6423, 6403, 15230, 28282],
    last: [
      [4888, 6],
      [11718, 6],
      [13488, 6],
      [24802, 6],
      [45244, 6],
    ],
  },
  {
    key: 'bhopal',
    iiser: 'Bhopal',
    name: 'B.Tech. Data Science and Engineering',
    seats2026: 80,
    round1: [1192, 4589, 4800, 12087, 23704],
    last: [
      [3105, 6],
      [6097, 3],
      [8581, 5],
      [20213, 6],
      [40962, 3],
    ],
  },
  {
    key: 'bhopal',
    iiser: 'Bhopal',
    name: 'B.Tech. Electrical Engineering and Computer Science',
    seats2026: 75,
    round1: [979, 4365, 4379, 10196, 23859],
    last: [
      [2885, 5],
      [6187, 5],
      [7099, 3],
      [19397, 5],
      [43378, 4],
    ],
  },
  {
    key: 'bhopal',
    iiser: 'Bhopal',
    name: 'BS in Economic Sciences',
    seats2026: 55,
    round1: [2241, 6327, 7542, 16279, 31870],
    last: [
      [5064, 6],
      [9691, 6],
      [12654, 6],
      [25509, 6],
      [49601, 6],
    ],
  },
  {
    key: 'tirupati',
    iiser: 'Tirupati',
    name: 'BS in Economic and Statistical Sciences',
    seats2026: 50,
    round1: [2498, 8935, 8295, 16717, 32711],
    last: [
      [5605, 9],
      [14715, 7],
      [14577, 8],
      [26418, 9],
      [48027, 9],
    ],
  },
];

/** IAT 2025 brochure section 14. */
const SEATS_2025: [string, number][] = [
  ['IISER Berhampur BS-MS', 300],
  ['IISER Bhopal BS-MS', 300],
  ['IISER Kolkata BS-MS', 280],
  ['IISER Kolkata BS-MS (Computational and Data Sciences)', 30],
  ['IISER Mohali BS-MS', 270],
  ['IISER Pune BS-MS', 288],
  ['IISER Tirupati BS-MS', 350],
  ['IISER Thiruvananthapuram BS-MS', 320],
  ['IISER Bhopal B.Tech.', 140],
  ['IISER Bhopal BS Economic Sciences', 35],
  ['IISER Tirupati BS Economic and Statistical Sciences', 50],
];

/** When each programme's admissions closed in 2026 (notices on the closing-rank page). */
const CLOSED_2026: [string, string][] = [
  ['Round 3', 'BS-MS IISER Pune'],
  ['Round 5', 'BS-MS IISER Mohali; BS-MS and BS-MS (CDS) IISER Kolkata'],
  ['Round 6', 'All IISER Bhopal programmes'],
  ['Round 7', 'BS-MS IISER Thiruvananthapuram'],
  ['Round 9', 'BS-MS IISER Berhampur; BS (Economic and Statistical Sciences) IISER Tirupati'],
];

export type Institute = {
  slug: string;
  name: string;
  founded: number;
  foundedSrc: string;
  place: string;
  site: string;
  programmes: string[];
  /** First-semester fee for the 2026 batch as the institute states it (general category). */
  fee: { text: string; src: string } | null;
  scholarship: { text: string; src: string } | null;
};

export const INSTITUTES: Institute[] = [
  {
    slug: 'kolkata',
    name: 'IISER Kolkata',
    founded: 2006,
    foundedSrc: 'https://www.iiserkol.ac.in/old/en/about-us/',
    place: 'Mohanpur, Nadia, West Bengal',
    site: 'https://www.iiserkol.ac.in',
    programmes: [
      '5-year BS-MS',
      '5-year BS-MS in Computational and Data Sciences (only at Kolkata)',
    ],
    fee: {
      text: 'Consolidated fees for new first-year students (autumn 2026): ₹72,441 for GE/OBC-NCL/EWS/KM and ₹18,650 for SC/ST/PD, with a 100% tuition fee waiver for SC/ST/PD students. The tentative 5-year total for the 2026 batch is ₹6,59,310 (₹1,21,400 for SC/ST/PD).',
      src: 'https://www.iiserkol.ac.in/web/assets/images/ck_editor_image/1775034514_fees_new_autumn_2026.pdf',
    },
    scholarship: {
      text: 'Fellowship rules are governed by the funding source, such as INSPIRE.',
      src: 'https://www.iiserkol.ac.in/web/assets/images/ck_editor_image/1789447650_Academic_guidelines.pdf',
    },
  },
  {
    slug: 'pune',
    name: 'IISER Pune',
    founded: 2006,
    foundedSrc: 'https://www.pib.gov.in/newsite/PrintRelease.aspx?relid=169183',
    place: 'Pashan, Pune, Maharashtra',
    site: 'https://www.iiserpune.ac.in',
    programmes: ['5-year BS-MS'],
    fee: null,
    scholarship: null,
  },
  {
    slug: 'mohali',
    name: 'IISER Mohali',
    founded: 2007,
    foundedSrc: 'https://www.iisermohali.ac.in/giving-to-iiser-mohali',
    place: 'Sector 81, Knowledge City, SAS Nagar (Mohali), Punjab',
    site: 'https://www.iisermohali.ac.in',
    programmes: ['5-year BS-MS (Geology and Environmental Sciences majors added from 2026)'],
    fee: {
      text: 'Semester I total for the 2026-27 BS-MS batch: ₹74,370, not including mess charges. SC/ST/PD students are exempted from tuition fees.',
      src: 'https://www.iisermohali.ac.in/files/archive/2026/deanoffice/FeeStructure2026-27/BS-MS_fee_structure_26-27.pdf',
    },
    scholarship: {
      text: 'A tuition fee waiver for 10 women BS-MS students a year at entry, and a merit-cum-means scholarship from the third semester for SC/ST/PwD, OBC-NCL and EWS students.',
      src: 'https://www.iisermohali.ac.in/files/archive/2026/deanoffice/Tuition_Fee_waiver.pdf',
    },
  },
  {
    slug: 'bhopal',
    name: 'IISER Bhopal',
    founded: 2008,
    foundedSrc: 'https://dair.iiserb.ac.in/aboutUs',
    place: 'Bhauri, Bhopal, Madhya Pradesh',
    site: 'https://www.iiserb.ac.in',
    programmes: [
      '5-year BS-MS',
      '4-year BS in Economic Sciences',
      '4-year B.Tech. in Chemical Engineering, Data Science and Engineering, and Electrical Engineering and Computer Science',
    ],
    fee: {
      text: 'Tuition for the 2026 batch is ₹44,400 a semester, waived for SC/ST/PwD students; one-time charges are ₹15,000 (including ₹5,000 caution money), and each semester adds user charges of ₹10,900 and hostel charges of ₹7,500. The notice gives no grand total.',
      src: 'https://www.iiserb.ac.in/assets/off_academic_affairs/fee_structure/BS-MS-mtech.pdf',
    },
    scholarship: {
      text: 'Students eligible for the INSPIRE-SHE scholarship are paid directly by the funding agency.',
      src: 'https://acad.iiserb.ac.in/aa_manuals/UG_Manual_2025.pdf',
    },
  },
  {
    slug: 'thiruvananthapuram',
    name: 'IISER Thiruvananthapuram',
    founded: 2008,
    foundedSrc: 'https://www.iisertvm.ac.in/pages/institute',
    place: 'Vithura, Thiruvananthapuram, Kerala',
    site: 'https://www.iisertvm.ac.in',
    programmes: ['5-year BS-MS'],
    fee: {
      text: 'BS-MS 2026 fee table: ₹75,800 for general and OBC students and ₹22,000 for SC/ST students (100% tuition fee exemption for SC/ST), mess charges not included.',
      src: 'https://academics.iisertvm.ac.in/fees',
    },
    scholarship: {
      text: 'INSPIRE-SHE for students in the top 1% of their Class 12 examination, and a fellowship covering tuition fees for students with family income up to ₹8 lakh a year.',
      src: 'https://academics.iisertvm.ac.in/scholarships-fellowships',
    },
  },
  {
    slug: 'tirupati',
    name: 'IISER Tirupati',
    founded: 2015,
    foundedSrc: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1549148',
    place: 'Srinivasapuram, Yerpedu Mandal, Tirupati district, Andhra Pradesh',
    site: 'https://www.iisertirupati.ac.in',
    programmes: [
      '5-year BS-MS',
      '4-year BS in Economic and Statistical Sciences (only at Tirupati)',
    ],
    fee: {
      text: 'August 2026 semester 1: ₹76,200 for GEN/OBC/EWS/KM and ₹17,100 for SC/ST/PD (no tuition fee).',
      src: 'https://www.iisertirupati.ac.in/wp-content/uploads/2026/07/AUG-2026-BS-MS-Sem-1.pdf',
    },
    scholarship: {
      text: 'Lists National Scholarship Portal schemes such as PM YASASVI and the Top Class scheme for ST students.',
      src: 'https://www.iisertirupati.ac.in/scholarships/',
    },
  },
  {
    slug: 'berhampur',
    name: 'IISER Berhampur',
    founded: 2016,
    foundedSrc: 'https://www.iiserbpr.ac.in/',
    place: 'Laudigam, Ganjam district (Berhampur), Odisha',
    site: 'https://www.iiserbpr.ac.in',
    programmes: ['5-year BS-MS'],
    fee: {
      text: 'BS-MS fee for 2026-27: an overall first-semester total of ₹78,000 for Gen/OBC/KM/EWS and ₹29,200 for SC/ST/PwD, who are exempt from tuition fees.',
      src: 'https://www.iiserbpr.ac.in/uploads/form/BS_MS_Fee__2026_27_1781598625_pdf.pdf',
    },
    scholarship: {
      text: 'A limited number of admitted students can receive the INSPIRE scholarship under DST rules.',
      src: 'https://iiserbpr.ac.in/uploads/form/BSMS%20Manual%20_Feb%202026.pdf',
    },
  },
];

const programmesOf = (inst: Institute) => PROGRAMMES.filter((p) => p.key === inst.slug);
const CATS = ['General (UR)', 'EWS', 'OBC-NCL', 'SC', 'ST'];

// ---------------------------------------------------------------- exam date
export function examDatePage(): string {
  const faqs: Faq[] = [
    {
      q: `When is IAT ${NEXT_IAT.year}?`,
      a: `On ${NEXT_IAT.examDate}, as a computer-based test, according to the IISER admissions website (checked ${CHECKED}). The full schedule comes with the IAT ${NEXT_IAT.year} brochure.`,
    },
    {
      q: 'When was IAT 2026 held?',
      a: 'On Sunday, 7 June 2026, from 9:00 am to 12:00 noon IST, as a computer-based test.',
    },
    {
      q: `When does IAT ${NEXT_IAT.year} registration start?`,
      a: `Not announced yet. For IAT 2026 the application ran from 5 March to 13 April 2026, and the IAT ${NEXT_IAT.year} dates will be announced on iiseradmission.in.`,
    },
  ];
  const body = `<h1>IAT ${NEXT_IAT.year} exam date</h1>
<p class="lead"><strong>IAT ${NEXT_IAT.year} is on ${escapeHtml(NEXT_IAT.examDate)}</strong>, a computer-based test with ${NEXT_IAT.questions} questions in Biology, Chemistry, Mathematics and Physics, according to the IISER admissions website. The other dates (application, admit card, result) come with the IAT ${NEXT_IAT.year} brochure, which is not out yet (checked ${CHECKED}).</p>
<h2>IAT 2026 schedule, for reference</h2>
<p>The last cycle, from the IAT 2026 brochure and the admissions site's notices:</p>
${timelineTable()}
<p>Next: <a href="/iiser/registration">registration</a> · <a href="/iiser/admit-card">admit card</a> · <a href="/iiser/result">result</a> · <a href="/iiser/counselling">counselling</a></p>
${sources([
  [SRC.live, `IISER admissions website, IAT ${NEXT_IAT.year} (live)`],
  [SRC.ib2026, 'IAT 2026 Information Brochure, dates table (archived copy)'],
  [SRC.result2026, 'Admissions site home page, 29 June 2026 (archived copy)'],
])}`;
  return iiserShell({
    path: '/iiser/exam-date',
    crumb: 'Exam date',
    title: `IAT ${NEXT_IAT.year} exam date and schedule | KiwiTeach`,
    description: `IAT ${NEXT_IAT.year} is on ${NEXT_IAT.examDate} (computer-based). The full IAT 2026 schedule from the official brochure: application, admit card, key, result, counselling.`,
    body,
    faqs,
  });
}

// ---------------------------------------------------------------- registration
export function registrationPage(): string {
  const faqs: Faq[] = [
    {
      q: 'What is the IAT application fee?',
      a: '₹2,000 for General, EWS, OBC and OBC-NCL candidates; ₹1,000 for SC, ST, PwD, Kashmiri Migrant and Kashmiri Pandit/Hindu (non-migrant) candidates; ₹12,000 for foreign nationals. The fee is not refunded (IAT 2026 brochure).',
    },
    {
      q: 'Who can apply for IAT?',
      a: 'For IAT 2026: candidates who passed Class 12 (or equivalent) in 2024, 2025 or 2026, or were appearing in 2026, with at least 60% aggregate marks (55% for SC/ST/PwD). The BS-MS needs at least three of Biology, Chemistry, Mathematics and Physics in Class 12; the Kolkata CDS, Bhopal B.Tech. and BS Economics, and Tirupati BS programmes need Mathematics.',
    },
    {
      q: 'Can I correct my IAT application form?',
      a: 'Yes, in the correction window: 16–18 April 2026 for IAT 2026, after the application closed on 13 April.',
    },
    {
      q: 'How many exam centres can I choose?',
      a: 'Eight preferred centres, according to the admissions FAQ. The centre allotted is printed on the hall ticket, and requests to change it are not entertained.',
    },
  ];
  const body = `<h1>IAT registration ${NEXT_IAT.year}: dates, fee, eligibility</h1>
<p class="lead">IAT applications are made online on the IISER admissions portal at iiseradmission.in. <strong>IAT ${NEXT_IAT.year} registration dates are not announced yet</strong> (checked ${CHECKED}). For IAT 2026 the application was open from <strong>5 March to 13 April 2026</strong>, with corrections on 16–18 April, and the fee was ₹2,000 (₹1,000 for SC/ST/PwD).</p>
${nextNote()}
<h2>Application dates (IAT 2026)</h2>
${timelineTable((e) => /application|Corrections/i.test(e))}
<h2>Application fee</h2>
${table(
  ['Category', 'Fee'],
  [
    ['General, EWS, OBC, OBC-NCL', '₹2,000'],
    ['SC, ST, PwD, Kashmiri Migrants, Kashmiri Pandit/Hindu families (non-migrants)', '₹1,000'],
    ['Foreign nationals', '₹12,000'],
  ],
)}
<p class="n">Non-refundable. IAT 2026 brochure, section 12.</p>
<h2>Eligibility (IAT 2026)</h2>
<ul>
<li>Class 12 (or equivalent) passed in 2024, 2025 or 2026, or appearing in 2026.</li>
<li>At least 60% aggregate marks in Class 12 (55% for SC/ST/PwD).</li>
<li>BS-MS: at least three of Biology, Chemistry, Mathematics and Physics in Class 12.</li>
<li>Mathematics in Class 12 for the BS-MS in Computational and Data Sciences (Kolkata), the B.Tech. and BS Economic Sciences (Bhopal) and the BS Economic and Statistical Sciences (Tirupati).</li>
</ul>
<h2>How to apply</h2>
<ol>
<li>Open the application portal from <a href="${SRC.live}" rel="nofollow">iiseradmission.in</a> when the IAT ${NEXT_IAT.year} application opens.</li>
<li>Fill in your details and Class 12 information, upload the photo and signature, and choose eight preferred exam centres.</li>
<li>Pay the application fee online and keep the confirmation.</li>
<li>Use the correction window if anything needs fixing; the hall ticket comes later through the same portal.</li>
</ol>
<p>The preference list of IISER programmes is filled in only after the result, at counselling, at no fee. See <a href="/iiser/counselling">IAT counselling</a> and the <a href="/iiser/seats">seat matrix</a>.</p>
${sources([
  [SRC.ib2026, 'IAT 2026 Information Brochure: sections 3, 12, 16 and 26 (archived copy)'],
  [SRC.faq2026, 'Admissions site FAQ, 2026 cycle (archived copy)'],
  [SRC.live, `IISER admissions website, IAT ${NEXT_IAT.year} (live)`],
])}`;
  return iiserShell({
    path: '/iiser/registration',
    crumb: 'Registration',
    title: `IAT registration ${NEXT_IAT.year}: dates, fee, eligibility | KiwiTeach`,
    description: `IAT registration: the 2026 application ran 5 March–13 April 2026, fee ₹2,000 (₹1,000 SC/ST/PwD). Eligibility, centres and how to apply, from the official brochure.`,
    body,
    faqs,
  });
}

// ---------------------------------------------------------------- admit card
export function admitCardPage(): string {
  const faqs: Faq[] = [
    {
      q: 'When is the IAT admit card released?',
      a: `For IAT 2026 the hall ticket was released on 24 May 2026, two weeks before the 7 June exam, and could be downloaded until 1 pm on exam day. The IAT ${NEXT_IAT.year} date is not announced yet.`,
    },
    {
      q: 'How do I download the IAT hall ticket?',
      a: 'Log in to your account on the IAT application portal (linked from iiseradmission.in) and download it there; it is not sent by post or email.',
    },
    {
      q: 'What should I bring to the IAT exam centre?',
      a: 'The hall ticket printed on A4 paper with your photo pasted, one original valid photo ID, a transparent water bottle and a ball pen. Nothing else is allowed in the hall.',
    },
    {
      q: 'Can I take a calculator into IAT?',
      a: 'No. An online non-programmable scientific calculator is on the screen; your own calculator, phone, smart watch and metal jewellery are not allowed.',
    },
  ];
  const body = `<h1>IAT admit card (hall ticket)</h1>
<p class="lead">The IAT hall ticket is downloaded from the candidate's account on the IAT application portal. <strong>For IAT 2026 it was released on 24 May 2026</strong> and could be downloaded until 1 pm on 7 June, exam day. The IAT ${NEXT_IAT.year} release date is not announced yet (checked ${CHECKED}).</p>
${nextNote()}
<h2>How to download it</h2>
<ol><li>Log in to your account on the IAT application portal, linked from <a href="${SRC.live}" rel="nofollow">iiseradmission.in</a>.</li><li>Download the hall ticket and check your name, photo, signature and exam centre.</li><li>Print it on A4 paper with a laser printer and paste your photograph in the box. Keep a second copy: the printout is collected in the hall.</li></ol>
<h2>What to bring</h2>
<ul>
<li>The printed hall ticket, valid only if your photo and signature print clearly.</li>
<li>At least one original, valid photo ID (voter ID, passport, PAN card, driving licence, Aadhaar, photo bank passbook, or a photo Class 10/12 marksheet, certificate or admit card), and a photocopy of it.</li>
<li>A transparent water bottle and a ball pen. Nothing else is allowed in the hall.</li>
</ul>
<h2>Exam day rules (IAT 2026)</h2>
<ul>
<li>Report by <strong>7:00 am</strong>; no entry after <strong>8:30 am</strong>. The exam runs 9:00 am to 12:00 noon.</li>
<li>No phones, smart watches, calculators or other electronic gadgets, and no jewellery or items containing metal.</li>
<li>An online non-programmable scientific calculator is provided on screen.</li>
<li>The exam centre is allotted from your eight choices and cannot be changed.</li>
</ul>
<p>Practise in the same format with the <a href="/iiser/mock-test">free IAT mock tests</a>.</p>
${sources([
  [SRC.ib2026, 'IAT 2026 Information Brochure: sections 16, 22 and 23 (archived copy)'],
  [SRC.faq2026, 'Admissions site FAQ, questions 7 and 8 (archived copy)'],
  [SRC.hallTicketDay, 'Admissions site home page, 7 June 2026 (archived copy)'],
])}`;
  return iiserShell({
    path: '/iiser/admit-card',
    crumb: 'Admit card',
    title: 'IAT admit card: release date, download, what to bring | KiwiTeach',
    description:
      'The IAT 2026 hall ticket came out on 24 May 2026 on the candidate portal. How to download it, what to bring and the exam-day rules, from the official brochure.',
    body,
    faqs,
  });
}

// ---------------------------------------------------------------- answer key
export function answerKeyPage(opts: { years: readonly number[] }): string {
  const faqs: Faq[] = [
    {
      q: 'When is the IAT answer key released?',
      a: 'The provisional key comes out on exam day: IAT 2026 was held and its provisional key displayed on 7 June 2026. Candidates could see their responses from 9 June and file objections from 9 to 13 June; the final key was online by 29 June 2026.',
    },
    {
      q: 'Is there a fee to challenge the IAT answer key?',
      a: 'The IAT 2026 brochure and the admissions site do not mention any fee for filing objections.',
    },
    {
      q: 'Where can I find answer keys for older IAT papers?',
      a: `KiwiTeach has every IAT paper from ${opts.years.length ? `${Math.min(...opts.years)} to ${Math.max(...opts.years)}` : '2017 to 2025'} with the answer and an explanation for each question, as free tests and PDFs.`,
    },
  ];
  const years = [...opts.years].sort((x, y) => y - x);
  const body = `<h1>IAT answer key</h1>
<p class="lead">IISER publishes a <strong>provisional IAT answer key on exam day</strong>, then the candidates' responses and an objection window, then the final key with the result. For IAT 2026 the provisional key came out on 7 June 2026, objections were open 9–13 June, and the final key was online by 29 June 2026.</p>
${nextNote()}
<h2>Answer key dates (IAT 2026)</h2>
${timelineTable((e) => /answer key|response|objections|Final answer/i.test(e))}
<p>In IAT 2025 the provisional key was shown on 25 May 2025 (the exam day) and objections were open from 29 May to 1 June 2025.</p>
<h2>Answer keys for every IAT paper</h2>
<p>Every question of these papers has its answer and an explanation; the first 10 open without signing in.</p>
<div class="row">${years.map((y) => `<a class="chip" href="/iiser/pyq/${y}">IAT ${y} answer key</a>`).join('')}</div>
<p class="n">Our answers to the 2023–2025 papers follow the official IISER key.</p>
${sources([
  [SRC.ib2026, 'IAT 2026 Information Brochure: section 16 (archived copy)'],
  [SRC.key2026, 'English Answer Key for IAT 2026 (Provisional), 7 June 2026 (archived copy)'],
  [SRC.result2026, 'Admissions site home page with the final key, 29 June 2026 (archived copy)'],
  [SRC.ib2025, 'IAT 2025 Information Brochure (archived copy)'],
  [SRC.objection2025, 'Admissions site, IAT 2025 objection window (archived copy)'],
])}`;
  return iiserShell({
    path: '/iiser/answer-key',
    crumb: 'Answer key',
    title: 'IAT answer key: provisional, objections, final | KiwiTeach',
    description:
      'The IAT 2026 provisional key came out on exam day (7 June 2026); objections ran 9–13 June. Dates from the official brochure, plus keys for every IAT paper 2017–2025.',
    body,
    faqs,
  });
}

// ---------------------------------------------------------------- result
export function resultPage(): string {
  const faqs: Faq[] = [
    {
      q: 'When is the IAT result declared?',
      a: `The IAT 2025 result was declared on 24 June 2025. The IAT 2026 result was online by 29 June 2026 (the exact date was not published). The IAT ${NEXT_IAT.year} result date is not announced yet.`,
    },
    {
      q: 'How is the IAT rank decided?',
      a: 'By the total marks out of 240. Getting a rank does not guarantee admission: offers depend on rank, category, preferences and seats in each counselling round.',
    },
    {
      q: 'Does everyone who takes IAT get a rank?',
      a: 'The IAT 2026 brochure says not every candidate will be awarded a rank. In IAT 2025, every candidate who scored at least one mark got a rank.',
    },
    {
      q: 'How do I check my IAT result?',
      a: 'Log in to the candidate portal linked from iiseradmission.in; the rank card can be viewed and downloaded there.',
    },
  ];
  const body = `<h1>IAT result</h1>
<p class="lead">The IAT result and rank card are published on the candidate portal, linked from iiseradmission.in. <strong>The IAT 2025 result was declared on 24 June 2025</strong>; the IAT 2026 result was online by 29 June 2026 and could be viewed until 9 July 2026. The rank list is made from the total marks out of 240.</p>
${nextNote()}
<h2>How the result works</h2>
<ul>
<li>The rank list is prepared from the total marks out of 240 (60 questions, +4 / −1).</li>
<li>Not every candidate is awarded a rank; the rank cut-off is announced by the admissions committee. In 2025, everyone who scored at least one mark got a rank.</li>
<li>The closing ranks IISER publishes are overall ranks.</li>
<li>A rank does not guarantee admission: the next step is <a href="/iiser/counselling">counselling</a>, where seats are offered by rank, category and preference.</li>
</ul>
<h2>Result dates</h2>
${table(
  ['Cycle', 'Result', 'After the result'],
  [
    [
      'IAT 2025',
      `Declared 24 June 2025 (${a(SRC.result2025, 'source')})`,
      'Rank card until 7 July 2025; counselling registration 26 June–7 July 2025',
    ],
    [
      'IAT 2026',
      `Online by 29 June 2026 (${a(SRC.result2026, 'source')})`,
      'Result viewable until 9 July 2026; counselling registration 2–9 July 2026',
    ],
    [`IAT ${NEXT_IAT.year}`, 'Not announced yet', '—'],
  ],
)}
<p>Not published officially: what the rank card shows field by field, and the tie-break rules.</p>
<p>See <a href="/iiser/cutoff">closing ranks for every IISER</a>.</p>
${sources([
  [SRC.ib2026, 'IAT 2026 Information Brochure: sections 19 and 24 (archived copy)'],
  [SRC.faq2026, 'Admissions site FAQ, question 10 (archived copy)'],
  [SRC.result2025, 'IAT 2025 result page (archived copy)'],
  [SRC.result2026, 'Admissions site home page, 29 June 2026 (archived copy)'],
])}`;
  return iiserShell({
    path: '/iiser/result',
    crumb: 'Result',
    title: 'IAT result: date, rank card and what comes next | KiwiTeach',
    description:
      'The IAT 2025 result came out on 24 June 2025; IAT 2026 by 29 June 2026. How the rank is made (marks out of 240), how to check it and what follows, from official notices.',
    body,
    faqs,
  });
}

// ---------------------------------------------------------------- counselling
export function counsellingPage(): string {
  const faqs: Faq[] = [
    {
      q: 'What is the IISER seat acceptance fee?',
      a: '₹35,000 (₹25,000 plus a ₹10,000 non-refundable administrative fee) for General, EWS, OBC, OBC-NCL, PwD and Kashmiri candidates, and ₹17,500 (₹12,500 plus ₹5,000 non-refundable) for SC/ST. It is paid once and adjusted against the first-semester fee.',
    },
    {
      q: 'What is freeze and float in IISER counselling?',
      a: 'After paying the seat acceptance fee you either freeze the seat and leave the later rounds, or float to be considered for programmes higher on your list if seats open. Float is the default; a freeze is final.',
    },
    {
      q: 'How many rounds does IISER counselling have?',
      a: 'IISER published closing ranks for nine rounds in 2026 and held nine rounds in 2025. Programmes close as they fill: in 2026 IISER Pune BS-MS closed with round 3.',
    },
    {
      q: 'Do I get the fee back if I withdraw?',
      a: 'If you withdraw before the round-wise withdrawal date, the whole fee is refunded; after it but before the final withdrawal date, ₹10,000 (₹5,000 for SC/ST) is deducted. After the final date, the admitting IISER’s rules apply.',
    },
  ];
  const body = `<h1>IISER counselling (IAT seat allotment)</h1>
<p class="lead">IISER counselling is <strong>entirely online</strong>. After the IAT result, candidates fill a preference list of programmes; seats are then offered round by round by rank, category, preferences and seats left. To accept a seat you pay the seat acceptance fee of <strong>₹35,000 (₹17,500 for SC/ST)</strong> and choose to freeze or float.</p>
${nextNote()}
<h2>Step by step</h2>
<ol>
<li><strong>Preference list</strong>: after the result, list the programmes you want from most to least preferred (at least one). There is no fee for this.</li>
<li><strong>Offers</strong>: each round, a seat is offered strictly on seats available, your IAT rank, your order of preferences and your category.</li>
<li><strong>Decide</strong> in the portal before the round's deadline. If you reject the offer or do nothing, you leave the counselling.</li>
<li><strong>Accept</strong> by paying the seat acceptance fee once, then <strong>freeze</strong> (keep this seat, no more rounds) or <strong>float</strong> (default: stay in for programmes higher on your list).</li>
<li><strong>Join</strong> the allotted IISER; the fee is adjusted against the first-semester fee. Inter-IISER transfers are not allowed.</li>
</ol>
<h2>Seat acceptance fee and refunds</h2>
${table(
  ['', 'General, EWS, OBC, OBC-NCL, PwD, KM', 'SC, ST'],
  [
    [
      'Seat acceptance fee',
      '₹35,000 (₹25,000 + ₹10,000 non-refundable)',
      '₹17,500 (₹12,500 + ₹5,000 non-refundable)',
    ],
    ['Withdraw before the round-wise date', 'Full refund', 'Full refund'],
    ['Withdraw before the final date', '₹10,000 deducted', '₹5,000 deducted'],
    ['After the final withdrawal date', 'Admitting IISER’s rules', 'Admitting IISER’s rules'],
  ],
)}
<p class="n">Withdrawal only through the WITHDRAW OFFER button in the portal; a withdrawn candidate cannot re-enter. Refunds start three weeks after admissions end, to the account used to pay.</p>
<h2>IAT 2026 counselling dates</h2>
${timelineTable((e) => /Counselling|withdrawal/i.test(e))}
<p class="n">Dates of rounds 4 to 9 and the round-wise withdrawal dates are not in the archived notices.</p>
<h2>When programmes closed in 2026</h2>
${table(
  ['Closed with', 'Programme'],
  CLOSED_2026.map(([r, p]) => [r, escapeHtml(p)]),
)}
<p>See the <a href="/iiser/cutoff">closing ranks by round</a> and the <a href="/iiser/seats">seat matrix</a>.</p>
${sources([
  [SRC.ib2026, 'IAT 2026 Information Brochure: sections 12, 14, 17, 18 and 26 (archived copy)'],
  [SRC.faq2026, 'Admissions site FAQ, section E (archived copy)'],
  [SRC.manual2026, 'User Manual for IAT 2026 Counselling (archived copy)'],
  [SRC.closing2026, 'Round-wise closing ranks 2026 with closure notices (archived copy)'],
  [SRC.rounds2025, 'Admissions site, IAT 2025 rounds (archived copy)'],
])}`;
  return iiserShell({
    path: '/iiser/counselling',
    crumb: 'Counselling',
    title: 'IISER counselling: rounds, fee, freeze and float | KiwiTeach',
    description:
      'How IAT counselling works, from the official brochure: preference list, rounds, ₹35,000 seat acceptance fee (₹17,500 SC/ST), freeze or float, and withdrawal refunds.',
    body,
    faqs,
  });
}

// ---------------------------------------------------------------- seats
export function seatsPage(): string {
  const bsms = PROGRAMMES.filter((p) => p.name.startsWith('BS-MS'));
  const other = PROGRAMMES.filter((p) => !p.name.startsWith('BS-MS'));
  const total = PROGRAMMES.reduce((s, p) => s + p.seats2026, 0);
  const total25 = SEATS_2025.reduce((s, [, x]) => s + x, 0);
  const faqs: Faq[] = [
    {
      q: 'How many seats are there in IISERs?',
      a: `${n(total)} seats (tentative, including supernumerary seats) for IAT 2026: ${n(bsms.reduce((s, p) => s + p.seats2026, 0))} in the BS-MS programmes and ${n(other.reduce((s, p) => s + p.seats2026, 0))} in the BS and B.Tech. programmes. IAT 2025 had ${n(total25)}.`,
    },
    {
      q: 'Which IISER has the most seats?',
      a: 'In 2026, IISER Bhopal had the most in all (300 BS-MS plus 250 in its B.Tech. and BS programmes); for BS-MS alone, IISER Thiruvananthapuram had the most, 320.',
    },
    {
      q: 'What is the reservation in IISER admissions?',
      a: 'SC 15%, ST 7.5%, OBC-NCL 27% and GEN-EWS 10%, with 5% for PwD within each category, and 3 supernumerary seats per IISER for Kashmiri Migrants and Kashmiri Pandit/Hindu families.',
    },
  ];
  const row = (p: Programme) => [`IISER ${p.iiser}`, escapeHtml(p.name), n(p.seats2026)];
  const body = `<h1>IISER seats ${NEXT_IAT.year}: seat matrix</h1>
<p class="lead"><strong>${n(total)} seats</strong> were offered through IAT 2026 (tentative, including supernumerary seats): ${n(bsms.reduce((s, p) => s + p.seats2026, 0))} in the 5-year BS-MS at the seven IISERs and ${n(other.reduce((s, p) => s + p.seats2026, 0))} in BS and B.Tech. programmes at Bhopal and Tirupati. The admissions site lists ${n(2343)} seats for ${NEXT_IAT.year} with the institute-wise split to come.</p>
<h2>Seats in 2026</h2>
${table(['IISER', 'Programme', 'Seats'], [...bsms, ...other].map(row), new Set([2]))}
<p><strong>Total: ${n(total)}</strong></p>
<h2>Seats in 2025</h2>
${table(
  ['Programme', 'Seats'],
  SEATS_2025.map(([p, x]) => [escapeHtml(p), n(x)]),
  new Set([1]),
)}
<p><strong>Total: ${n(total25)}</strong>. From 2025 to 2026, Tirupati's BS-MS went from 350 to 250, Mohali's from 270 to 275, and Bhopal's B.Tech. and BS seats from 175 to 250.</p>
<h2>Reservation</h2>
<p>SC 15%, ST 7.5%, OBC-NCL 27% and GEN-EWS 10%; PwD 5% within each category (horizontal); 3 supernumerary seats per IISER for Kashmiri Migrants and Kashmiri Pandit/Hindu families (non-migrants). A category-wise seat count per programme is not published.</p>
<p>See the <a href="/iiser/cutoff">closing ranks</a> and the <a href="/iiser/institutes">seven IISERs</a>.</p>
${sources([
  [SRC.ib2026, 'IAT 2026 Information Brochure: sections 6 and 15 (archived copy)'],
  [SRC.ib2025, 'IAT 2025 Information Brochure: section 14 (archived copy)'],
  [SRC.seat2027, `Seat matrix ${NEXT_IAT.year}, admissions site (live)`],
])}`;
  return iiserShell({
    path: '/iiser/seats',
    crumb: 'Seats',
    title: `IISER seats: ${n(total)} in 2026, seat matrix by IISER | KiwiTeach`,
    description: `Total seats in IISERs through IAT: ${n(total)} in 2026 (${n(total25)} in 2025), by institute and programme, with reservation rules, from the official brochures.`,
    body,
    faqs,
  });
}

// ---------------------------------------------------------------- cutoff
export function cutoffPage(): string {
  const label = (p: Programme) => `IISER ${p.iiser} ${p.name}`;
  const pune = PROGRAMMES.find((p) => p.iiser === 'Pune') as Programme;
  const faqs: Faq[] = [
    {
      q: 'What is the IISER cutoff?',
      a: `IISERs publish closing ranks, not marks: the last overall rank offered a seat in each programme and category in each round. In 2026, round 1 closed at overall rank ${n(pune.round1[0])} for BS-MS at IISER Pune (General), the highest-ranked cutoff, and the last BS-MS General closing ranks ranged up to ${n(5433)} (IISER Berhampur, round 9).`,
    },
    {
      q: 'Is there a minimum marks cutoff for IAT?',
      a: 'No marks cutoff is published. The brochure says only that a rank cut-off will be announced; IISER closing ranks are what decide admission.',
    },
    {
      q: 'Are IISER closing ranks category ranks?',
      a: 'No. The admissions site notes that the closing ranks shown are overall ranks, for every category column.',
    },
  ];
  const r1 = table(
    ['Programme', ...CATS],
    PROGRAMMES.map((p) => [escapeHtml(label(p)), ...p.round1.map((x) => n(x))]),
    new Set([1, 2, 3, 4, 5]),
  );
  const last = table(
    ['Programme', ...CATS],
    PROGRAMMES.map((p) => [
      escapeHtml(label(p)),
      ...p.last.map(([x, r]) => `${n(x)} <span class="n">R${r}</span>`),
    ]),
    new Set([1, 2, 3, 4, 5]),
  );
  const body = `<h1>IISER cutoff 2026: closing ranks</h1>
<p class="lead">IISER admission cutoffs are <strong>closing ranks</strong>: the last IAT overall rank offered a seat in each programme and category, round by round. In IAT 2026 counselling, <strong>IISER Pune BS-MS was the hardest to get</strong>, closing at overall rank ${n(pune.round1[0])} for General in round 1 and ${n(pune.last[0][0])} by round 3, when it filled. All numbers below are official overall ranks.</p>
<h2>Round 1 closing ranks, 2026</h2>
${r1}
<h2>Last published closing rank, 2026</h2>
<p>For each programme and category, the rank from the latest round that published one (R = round). We put this table together from the official round-wise tables; the admissions site does not publish it as one table.</p>
${last}
<p class="n">Ranks can move both ways between rounds. PwD and Kashmiri Migrant closing ranks, and every round, are on the official page. The 2025 closing ranks were published as images on the admissions site.</p>
<h2>How to read these</h2>
<ul>
<li>A smaller rank is better: if your overall rank is at or below a programme's closing rank for your category, a seat in that category reached your rank in that round.</li>
<li>Seats open up in later rounds as candidates withdraw or float, so ranks usually rise until the programme fills.</li>
<li>No marks cutoff is published; the rank list is made from marks out of 240.</li>
</ul>
<p>See <a href="/iiser/counselling">how counselling works</a> and the <a href="/iiser/seats">seat matrix</a>.</p>
${sources([
  [
    SRC.closing2026,
    'Round-wise closing ranks for IAT 2026, rounds 1–9 (archived copy, 24 October 2026)',
  ],
  [SRC.closing2025, 'Closing ranks for IAT 2025 (images, archived copy)'],
  [SRC.ib2026, 'IAT 2026 Information Brochure: section 19 (archived copy)'],
])}`;
  return iiserShell({
    path: '/iiser/cutoff',
    crumb: 'Cutoff',
    title: 'IISER cutoff 2026: closing ranks for every IISER | KiwiTeach',
    description:
      'Official IISER closing ranks for IAT 2026: round 1 and the last round for every IISER and programme, by category (overall ranks). Pune BS-MS closed at rank 809.',
    body,
    faqs,
  });
}

// ---------------------------------------------------------------- institutes
export function institutesPage(): string {
  const rows = INSTITUTES.map((i) => {
    const seats = programmesOf(i).reduce((s, p) => s + p.seats2026, 0);
    return [
      `<a href="/iiser/institutes/${i.slug}">${escapeHtml(i.name)}</a>`,
      String(i.founded),
      escapeHtml(i.place),
      n(seats),
    ];
  });
  const faqs: Faq[] = [
    {
      q: 'How many IISERs are there?',
      a: 'Seven admit students through IAT: Berhampur, Bhopal, Kolkata, Mohali, Pune, Thiruvananthapuram and Tirupati.',
    },
    {
      q: 'Which is the oldest IISER?',
      a: 'IISER Kolkata and IISER Pune were both established in 2006; Mohali followed in 2007, Bhopal and Thiruvananthapuram in 2008, Tirupati in 2015 and Berhampur in 2016.',
    },
    {
      q: 'Which IISER is the hardest to get into?',
      a: 'By 2026 closing ranks, IISER Pune BS-MS: it closed at overall rank 263 for General in round 1 and filled by round 3. We do not rank institutes on anything else.',
    },
  ];
  const body = `<h1>The seven IISERs</h1>
<p class="lead">Seven Indian Institutes of Science Education and Research admit students through the IISER Aptitude Test: <strong>Berhampur, Bhopal, Kolkata, Mohali, Pune, Thiruvananthapuram and Tirupati</strong>. All offer the 5-year BS-MS; Kolkata, Bhopal and Tirupati also have other programmes.</p>
${table(['IISER', 'Founded', 'Location', 'Seats (2026)'], rows, new Set([1, 3]))}
<h2>Other institutes that use IAT</h2>
<p>From the IAT 2026 brochure; candidates also apply to each separately: IISc Bengaluru (4-year BS Research), IIT Madras (4-year BS), IIT Guwahati (4-year BS in Biomedical Science and Engineering), IACS Kolkata (BS-MS) and IIEST Shibpur (5-year BS-MS in Chemistry, Physics and Applied Geology).</p>
<h2>Scholarships</h2>
<p>Admitted students can get a limited number of DST INSPIRE scholarships (FAQ, 2026 cycle). INSPIRE-SHE pays ₹80,000 a year (₹5,000 a month plus a ₹20,000 summer mentorship grant) to students in the top 1% of their Class 12 board pursuing integrated MS courses at IISERs and similar institutes (${a(SRC.inspire, 'INSPIRE-SHE FAQ')}). SC/ST/PwD students are exempt from tuition fees at the IISERs whose fee notices we checked.</p>
${sources([
  [SRC.ib2026, 'IAT 2026 Information Brochure: sections 1, 2, 15 and 25 (archived copy)'],
  [SRC.faq2026, 'Admissions site FAQ (archived copy)'],
  ...INSTITUTES.map((i): [string, string] => [i.foundedSrc, `${i.name}: founding year`]),
])}`;
  return iiserShell({
    path: '/iiser/institutes',
    crumb: 'Institutes',
    title: 'The seven IISERs: seats, programmes, founding | KiwiTeach',
    description:
      'The seven IISERs that admit through IAT: Berhampur, Bhopal, Kolkata, Mohali, Pune, Thiruvananthapuram, Tirupati. Founding year, location, seats and programmes.',
    body,
    faqs,
  });
}

export function institutePage(slug: string): string | null {
  const inst = INSTITUTES.find((i) => i.slug === slug);
  if (!inst) return null;
  const progs = programmesOf(inst);
  const seats = progs.reduce((s, p) => s + p.seats2026, 0);
  const bsms = progs.find((p) => p.name === 'BS-MS');
  const city = inst.name.replace('IISER ', '');
  const faqs: Faq[] = [
    {
      q: `How do I get admission to ${inst.name}?`,
      a: `Through the IISER Aptitude Test (IAT): apply on iiseradmission.in, take the exam, then list ${inst.name}'s programmes in the counselling preference form. Seats are offered by IAT rank, category and preference.`,
    },
    {
      q: `How many seats does ${inst.name} have?`,
      a: `${n(seats)} through IAT 2026: ${progs.map((p) => `${p.name} ${n(p.seats2026)}`).join(', ')}.`,
    },
    ...(bsms
      ? [
          {
            q: `What is the ${inst.name} cutoff?`,
            a: `In IAT 2026 counselling, BS-MS at ${inst.name} closed at overall rank ${n(bsms.round1[0])} for General in round 1; the last published General closing rank was ${n(bsms.last[0][0])} (round ${bsms.last[0][1]}).`,
          },
        ]
      : []),
    {
      q: `What is the fee at ${inst.name}?`,
      a: inst.fee
        ? inst.fee.text
        : `${inst.name}'s fee notice could not be checked (its website was not reachable when we checked, ${CHECKED}); see ${inst.site}.`,
    },
  ];
  const cut = progs.map((p) => [escapeHtml(p.name), n(p.seats2026), ...p.round1.map((x) => n(x))]);
  const body = `<h1>${escapeHtml(inst.name)}: admission through IAT</h1>
<p class="lead">The Indian Institute of Science Education and Research ${escapeHtml(city)}, established in <strong>${inst.founded}</strong>, is in ${escapeHtml(inst.place)}. It admits students through the IISER Aptitude Test to ${escapeHtml(inst.programmes.join('; '))}, with <strong>${n(seats)} seats</strong> in 2026.</p>
<h2>Seats and 2026 round 1 closing ranks</h2>
${table(['Programme', 'Seats', ...CATS], cut, new Set([1, 2, 3, 4, 5, 6]))}
<p class="n">Official overall ranks. ${progs
    .map(
      (p) =>
        `${escapeHtml(p.name)}: last published General closing rank ${n(p.last[0][0])} in round ${p.last[0][1]}.`,
    )
    .join(' ')} All rounds on the <a href="/iiser/cutoff">IISER cutoff</a> page.</p>
<h2>Fees</h2>
<p>${inst.fee ? `${escapeHtml(inst.fee.text)} (${a(inst.fee.src, `${inst.name} fee notice`)})` : `Not checked: ${escapeHtml(inst.name)}'s website could not be reached on ${CHECKED}. See ${a(inst.site, inst.site)}.`}</p>
<p class="n">Fees are paid to the institute after admission; the IAT seat acceptance fee is adjusted against the first-semester fee.</p>
${inst.scholarship ? `<h2>Scholarships</h2><p>${escapeHtml(inst.scholarship.text)} (${a(inst.scholarship.src, 'source')}) Admitted students can also apply for DST INSPIRE-SHE.</p>` : ''}
<h2>Key facts</h2>
${table(
  ['', ''],
  [
    ['Established', `${inst.founded} (${a(inst.foundedSrc, 'source')})`],
    ['Location', escapeHtml(inst.place)],
    ['Website', a(inst.site, inst.site.replace('https://', ''))],
    ['Admission', '<a href="/iiser">IISER Aptitude Test (IAT)</a>, then online counselling'],
  ],
)}
<p class="row">${INSTITUTES.filter((i) => i.slug !== inst.slug)
    .map((i) => `<a class="chip" href="/iiser/institutes/${i.slug}">${escapeHtml(i.name)}</a>`)
    .join('')}</p>
${sources([
  [SRC.ib2026, 'IAT 2026 Information Brochure: sections 2 and 15 (archived copy)'],
  [SRC.closing2026, 'Round-wise closing ranks for IAT 2026 (archived copy)'],
  ...(inst.fee ? ([[inst.fee.src, `${inst.name} fee notice`]] as [string, string][]) : []),
  [inst.foundedSrc, `${inst.name}: founding year`],
])}`;
  return iiserShell({
    path: `/iiser/institutes/${inst.slug}`,
    crumb: inst.name,
    title: `${inst.name}: seats, cutoff, fees, admission | KiwiTeach`,
    description: `${inst.name} (est. ${inst.founded}): ${n(seats)} seats through IAT 2026, official closing ranks, first-semester fee and programmes, from official sources.`,
    body,
    faqs,
  });
}
