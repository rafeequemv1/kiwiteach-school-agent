/**
 * /neet/eligibility and /neet/exam-day: fact pages written from NTA's
 * Information Bulletin NEET (UG)-2026 (chapters 6, 8 and 10-13). No database
 * reads. Recheck both against the 2027 bulletin when NTA publishes it.
 */
import { DOC_CSS, DOCS, docFigure } from './neet-docs';
import { PATTERN } from './pyq-pattern-page';
import { NEET_SUBJECTS, ORIGIN, pageShell } from './pyq-subject-page';

const CHECKED = PATTERN.checked;
const BULLETIN = PATTERN.bulletin;

export type Faq = { q: string; a: string };

export function shell(opts: {
  path: string;
  crumb: string;
  title: string;
  description: string;
  body: string;
  faqs: Faq[];
  /** Replaces the default "Official source" paragraph (the 2026 bulletin). */
  sources?: string;
  /** The Hindi version's path, when the page has one (/hi/neet/what-is-neet). */
  hindi?: string;
}): string {
  const url = `${ORIGIN}${opts.path}`;
  const crumbs = [
    { name: 'Home', item: `${ORIGIN}/` },
    { name: 'NEET', item: `${ORIGIN}/neet` },
    { name: opts.crumb, item: url },
  ];
  const ld = [
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: opts.title,
      description: opts.description,
      inLanguage: 'en-IN',
      isPartOf: { '@id': `${ORIGIN}/#website` },
      publisher: { '@id': `${ORIGIN}/#organization` },
      citation: BULLETIN,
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
      mainEntity: opts.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];
  const faqs = opts.faqs.map((f) => `<h3>${f.q}</h3>\n<p>${f.a}</p>`).join('\n');
  const main = `${opts.body}
<h2>Questions</h2>
${faqs}
<h2>Official source</h2>
${opts.sources ?? `<p>NTA, <a href="${BULLETIN}" rel="nofollow">Information Bulletin NEET (UG)-2026</a>. Updates are posted on <a href="${PATTERN.ntaSite}" rel="nofollow">neet.nta.nic.in</a>. Last checked ${CHECKED}; the 2027 bulletin is not out yet.</p>`}
<p class="chips"><a class="chip" href="/neet/exam-pattern">Exam pattern</a><a class="chip" href="/neet/syllabus">Syllabus</a><a class="chip" href="/neet/eligibility">Eligibility</a><a class="chip" href="/neet/exam-day">Exam day</a><a class="chip" href="/neet/exam-date">Exam date 2027</a><a class="chip" href="/neet/application-form">Application form</a><a class="chip" href="/neet/admit-card">Admit card</a><a class="chip" href="/neet/answer-key">Answer key</a><a class="chip" href="/neet/result">Result</a><a class="chip" href="/neet/cutoff">Cutoff</a><a class="chip" href="/neet/exam-centres">Exam centres</a><a class="chip" href="/neet/courses-after-neet">Courses after NEET</a><a class="chip" href="/neet/preparation-strategy">Preparation strategy</a><a class="chip" href="/neet/chapter-weightage">Chapter weightage</a></p>
<p style="margin-top:24px"><a class="cta" href="/neet/pyq">Try a real NEET paper as a timed test →</a></p>
<style>${DOC_CSS}table.chap td:last-child,table.chap th:last-child{text-align:left}.box{background:#f4f4f5;border-radius:12px;padding:4px 16px;margin:8px 0 12px}.n{color:#71717a;font-size:.86rem}</style>
`;
  return pageShell({
    title: opts.title,
    description: opts.description,
    url,
    crumbs,
    ld,
    nav: NEET_SUBJECTS,
    main,
    ...(opts.hindi ? { alternates: { en: url, hi: `${ORIGIN}${opts.hindi}` } } : {}),
  });
}

export const ELIGIBILITY_FAQS: Faq[] = [
  {
    q: 'What is the minimum age for NEET 2026?',
    a: '17 years by 31 December 2026, so a candidate must be born on or before 31 December 2009. The same date applies to every category.',
  },
  {
    q: 'Is there an upper age limit for NEET?',
    a: 'No. NMC removed the upper age limit (letter of 9 March 2022), and the 2026 bulletin confirms there is none.',
  },
  {
    q: 'Can I appear for NEET while my Class 12 result is awaited?',
    a: 'Yes. You can apply and sit the exam, but you must have passed the qualifying examination by the first round of counselling to be admitted.',
  },
  {
    q: 'Can I take Biology as an additional subject after Class 12?',
    a: 'Yes. Since NMC’s public notice of 22 November 2023, candidates who studied Physics, Chemistry, Biology/Biotechnology and English as additional subjects after Class 12, from a recognised board, may appear, with documentary proof of passing.',
  },
  {
    q: 'What is the NEET qualifying percentile?',
    a: '50th percentile for General and General-EWS, 40th for SC, ST and OBC-NCL, 45th for PwBD General/EWS and 40th for PwBD SC/ST/OBC-NCL. The Government may lower these for a year if too few candidates qualify.',
  },
];

export function eligibilityPage(): string {
  const body = `<h1>NEET eligibility 2026: age, Class 12 subjects and qualifying percentile</h1>
<div class="box"><p>To sit <strong>NEET (UG) 2026</strong> you must be <strong>17 by 31 December 2026</strong> (born on or before 31 December 2009), with <strong>no upper age limit</strong>, and have passed or be taking Class 12 (or an equivalent) with <strong>Physics, Chemistry, Biology/Biotechnology and English</strong>, practicals included. To be eligible for admission you then need at least the <strong>50th percentile</strong> (40th for SC, ST and OBC-NCL).</p></div>
<p class="n">Source: NTA, Information Bulletin NEET (UG)-2026, chapters 6 and 8. Admission rules (seat quotas, Class 12 marks for admission, domicile) are set by MCC and the states, not by this bulletin.</p>
<h2>Age</h2>
<table class="chap"><tbody>
<tr><td>Minimum age</td><td>17 years by 31 December 2026: born on or before 31 December 2009 (all categories), as per GMER-2023 (amended 16 June 2023)</td></tr>
<tr><td>Upper age limit</td><td>None</td></tr>
</tbody></table>
${docFigure(DOCS.age)}
<h2>Qualifying examination</h2>
<p>NTA lists seven routes (codes 01–07). In short:</p>
<ul>
<li><strong>01:</strong> appearing in Class 12 this year: you may sit NEET but must pass before the first counselling round. This also covers Physics, Chemistry, Biology/Biotechnology and English taken as additional subjects after Class 12 from a recognised board.</li>
<li><strong>02:</strong> passed Class 12 (or ISC) after 12 years of study with Physics, Chemistry, Biology/Biotechnology and English, including practicals.</li>
<li><strong>03:</strong> Intermediate or pre-degree science exam with the same subjects and English.</li>
<li><strong>04:</strong> pre-professional or pre-medical exam with the same subjects and English.</li>
<li><strong>05:</strong> first year of a three-year degree with Physics, Chemistry and Biology/Biotechnology, after a qualifying exam with those subjects and English.</li>
<li><strong>06:</strong> B.Sc. with at least two of Physics, Chemistry, Biology (Botany, Zoology)/Biotechnology, after a qualifying exam with Physics, Chemistry, Biology and English.</li>
<li><strong>07:</strong> any other exam equal in scope and standard (for example a foreign or international board).</li>
</ul>
<h2>NRI, OCI and foreign nationals</h2>
<p>NRIs, OCI cardholders, persons of Indian origin and foreign nationals may appear; admission depends on the rules of each state, institution and the Government of India. NRI and OCI candidates upload a certificate from the Indian diplomatic mission; foreign nationals upload proof of citizenship. Indian citizens and OCI cardholders who plan to study medicine abroad must also qualify NEET.</p>
<h2>Qualifying percentile (to be eligible for admission)</h2>
<table class="chap"><thead><tr><th>Category</th><th>Minimum percentile</th></tr></thead><tbody>
<tr><td>General (UR), General-EWS</td><td>50th</td></tr>
<tr><td>SC, ST, OBC-NCL</td><td>40th</td></tr>
<tr><td>PwBD: UR, General-EWS</td><td>45th</td></tr>
<tr><td>PwBD: SC, ST, OBC-NCL</td><td>40th</td></tr>
</tbody></table>
<p>The percentile is worked out from the highest marks in the All India merit list. If too few candidates qualify, the Government may lower the cut-off for that year only.</p>
<h2>Ties in rank</h2>
<p>Equal marks are separated in this order: higher Biology marks, then Chemistry, then Physics; then a lower ratio of wrong to right answers overall, then in Biology, Chemistry and Physics; and finally a random draw overseen by an expert committee.</p>
<h2>Application fee, 2026</h2>
<table class="chap"><thead><tr><th>Category</th><th>Fee</th></tr></thead><tbody>
<tr><td>General</td><td>₹1,700</td></tr>
<tr><td>General-EWS, OBC-NCL</td><td>₹1,600</td></tr>
<tr><td>SC, ST, PwBD, third gender</td><td>₹1,000</td></tr>
<tr><td>Centre outside India</td><td>₹9,500</td></tr>
</tbody></table>
${docFigure(DOCS.datesFees)}`;
  return shell({
    path: '/neet/eligibility',
    crumb: 'Eligibility',
    title: 'NEET eligibility 2026: age limit and subjects | KiwiTeach',
    description:
      'NEET (UG) 2026 eligibility from the NTA bulletin: 17 by 31 Dec 2026 (born on or before 31 Dec 2009), no upper age limit, Class 12 with Physics, Chemistry, Biology and English, 50th percentile (40th reserved) to qualify, fees.',
    body,
    faqs: ELIGIBILITY_FAQS,
  });
}

export const EXAM_DAY_FAQS: Faq[] = [
  {
    q: 'What is the last entry time for NEET?',
    a: '1:30 pm. Nobody is let in after that under any circumstances. Gates open at 11:00 am.',
  },
  {
    q: 'What documents do I need on NEET exam day?',
    a: 'A printed admit card with your photo pasted, one passport-size photo for the attendance sheet, one 4×6 inch colour photo on a white background pasted on the proforma, an original valid photo ID, and the PwBD certificate if you claim relaxation.',
  },
  {
    q: 'Can I bring a pen or a water bottle?',
    a: 'No. Pens are on the barred list, so do not bring one. Water bottles and food are not allowed, except that diabetic candidates may bring sugar tablets, fruit and a transparent water bottle with prior intimation.',
  },
  {
    q: 'Can I wear a watch or jewellery?',
    a: 'No. Watches, bracelets, ornaments and metal items, belts, caps, goggles and wallets are all barred.',
  },
  {
    q: 'Is there a re-test if I miss NEET?',
    a: 'No. NTA does not hold a re-test for candidates who cannot appear on the scheduled date, for any reason.',
  },
];

export function examDayPage(): string {
  const body = `<h1>NEET exam day: reporting time, documents, dress code and barred items</h1>
<div class="box"><p>On <strong>NEET (UG) 2026</strong> day (${PATTERN.examDate}) the centre opened at <strong>11:00 am</strong>, the <strong>last entry was 1:30 pm</strong>, and the paper ran <strong>2:00 to 5:00 pm</strong>. Bring the printed <strong>admit card</strong> with your photo, <strong>two more photos</strong> and an <strong>original photo ID</strong>; nothing else. Wear light clothes with short sleeves and low-heeled sandals or slippers.</p></div>
<p class="n">Source: NTA, Information Bulletin NEET (UG)-2026, chapters 10–13. The 2027 date is not announced yet; check your admit card for your timings.</p>
<h2>Timeline, 2026</h2>
<table class="chap"><tbody>
<tr><td>11:00 am</td><td>Reporting and entry begin</td></tr>
<tr><td>1:30 pm</td><td>Last entry; gates close</td></tr>
<tr><td>1:30–1:45 pm</td><td>Instructions and admit card check</td></tr>
<tr><td>1:45 pm</td><td>Test booklet handed out</td></tr>
<tr><td>1:50 pm</td><td>Write your details on the booklet</td></tr>
<tr><td>2:00 pm</td><td>Test starts</td></tr>
<tr><td>5:00 pm</td><td>Test ends (6:00 pm for eligible PwD/PwBD candidates)</td></tr>
</tbody></table>
${docFigure(DOCS.examDay)}
<p>Signals are given at the start, at half-time and before the end. Nobody may leave before the test ends, and the OMR sheet must be handed to the invigilator.</p>
<h2>What to bring (only these)</h2>
<ul>
<li>Printed admit card, with a passport-size photo (the same as in the application) pasted on it</li>
<li>One more passport-size photo, for the attendance sheet</li>
<li>One postcard-size (4×6 inch) colour photo on a white background, pasted on the proforma that comes with the admit card</li>
<li>One original, valid photo ID: PAN card, driving licence, voter ID, passport, Aadhaar, DigiLocker or APAAR ID</li>
<li>PwBD certificate or certificate of physical limitation to write, if claiming relaxation</li>
</ul>
<h2>Barred items</h2>
<ul>
<li>Any paper, printed or written; geometry or pencil box, pouch, pen, scale, writing pad, eraser, calculator, log table, pen drive</li>
<li>Mobile phone, Bluetooth, earphones, microphone, pager, health band</li>
<li>Wallet, goggles, handbag, belt, cap</li>
<li>Watch, bracelet, camera, any ornament or metal item</li>
<li>Food, open or packed, and water bottles (diabetic candidates may bring sugar tablets, fruit and a transparent water bottle with prior intimation, but not packed food)</li>
</ul>
<p>There is no place at the centre to leave belongings. Frisking uses metal detectors, and there may be biometric and face checks; the exam is videographed.</p>
<h2>Dress code</h2>
<ul>
<li>Light clothes; heavy clothes and long sleeves are not preferred</li>
<li>Slippers or low-heeled sandals</li>
<li>Candidates in cultural or customary dress, or with articles of faith, should report early (by 12:30 pm) for frisking</li>
<li>Any exception for medical reasons needs NTA approval before admit cards are issued</li>
</ul>
<h2>Admit card</h2>
<p>Download it from neet.nta.nic.in; it is not posted and no duplicate is given at the centre. If a detail or photo on it is wrong, call the NTA helpline (10 am–5 pm) and still appear with the admit card you have. Keep it safe after the exam.</p>
<h2>For parents</h2>
<p>NTA suggests visiting the centre a day before to check the route, and leaving early on the day to allow for traffic and weather: late arrival after 1:30 pm means no entry.</p>`;
  return shell({
    path: '/neet/exam-day',
    crumb: 'Exam day',
    title: 'NEET exam day rules: timing, documents, dress code | KiwiTeach',
    description:
      'NEET (UG) exam day rules from the NTA 2026 bulletin: entry from 11 am, last entry 1:30 pm, test 2–5 pm; admit card, photos and photo ID to bring; dress code; barred items such as pens, watches and water bottles.',
    body,
    faqs: EXAM_DAY_FAQS,
  });
}
