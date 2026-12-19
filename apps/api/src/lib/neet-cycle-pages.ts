/**
 * NEET exam-cycle pages: exam date (2027), the 2026 re-exam, application form,
 * admit card, answer key, result and "what is NEET". Facts come from NTA's
 * Information Bulletin NEET (UG)-2026, NTA public notices (linked) and NTA's
 * NEET page on nta.gov.in. Each states when it was checked. Update these when
 * the 2027 bulletin and notices come out.
 */
import { DOCS, docFigure } from './neet-docs';
import { type Faq, shell } from './neet-fact-pages';
import { PATTERN } from './pyq-pattern-page';

const BULLETIN = PATTERN.bulletin;
const CHECKED = PATTERN.checked;
const NTA_NEET_PAGE = 'https://nta.gov.in/exams/neet/';
const NOTICE = (id: string) => `https://nta.ac.in/Download/Notice/Notice_${id}.pdf`;

function sources(items: Array<[string, string]>): string {
  return `<ul>${items.map(([label, href]) => `<li><a href="${href}" rel="nofollow">${label}</a></li>`).join('')}</ul><p class="n">Last checked ${CHECKED}. Updates are posted on <a href="${PATTERN.ntaSite}" rel="nofollow">neet.nta.nic.in</a> and <a href="https://nta.ac.in/" rel="nofollow">nta.ac.in</a>.</p>`;
}

const BULLETIN_SRC: [string, string] = ['NTA, Information Bulletin NEET (UG)-2026', BULLETIN];

// ---------------------------------------------------------------- exam date

export const EXAM_DATE_FAQS: Faq[] = [
  {
    q: 'When is NEET 2027?',
    a: 'NTA has not notified the exact date yet. Its NEET page gives the usual schedule: the exam on the first Sunday of May 2027 (which is 2 May 2027), in a single shift across the country.',
  },
  {
    q: 'When will NEET 2027 registration start?',
    a: 'NTA’s NEET page says the online application window runs in February–March 2027, with the information bulletin in February 2027. The exact dates come with the bulletin.',
  },
  {
    q: 'When was NEET 2026 held?',
    a: 'It was first held on 3 May 2026. NTA then held a re-examination on 21 June 2026 (2:00 to 5:15 pm), announced in its public notice of 15 May 2026.',
  },
];

export function examDatePage(): string {
  const body = `<h1>NEET 2027 exam date: what NTA has said so far</h1>
<div class="box"><p>NTA has <strong>not yet notified the exact NEET (UG) 2027 date</strong> (checked ${CHECKED}). Its NEET page gives the usual cycle: <strong>information bulletin in February 2027</strong>, <strong>registration February–March 2027</strong>, the <strong>exam on the first Sunday of May 2027</strong> (2 May 2027) in a single shift, and <strong>answer key and results in June 2027</strong>.</p></div>
<h2>Expected NEET 2027 schedule</h2>
<table class="chap"><thead><tr><th>Stage</th><th>When (per NTA’s NEET page)</th></tr></thead><tbody>
<tr><td>Information bulletin</td><td>February 2027</td></tr>
<tr><td>Online registration and application</td><td>February – March 2027</td></tr>
<tr><td>Exam day</td><td>First Sunday of May 2027 (2 May 2027), single shift nationwide</td></tr>
<tr><td>Answer key challenge and result</td><td>June 2027</td></tr>
</tbody></table>
<p class="n">These are NTA’s general timings, not a dated notice. We will replace them with the exact dates when the 2027 bulletin is published.</p>
<h2>How the 2026 cycle ran</h2>
<table class="chap"><thead><tr><th>Stage</th><th>NEET (UG) 2026</th></tr></thead><tbody>
<tr><td>Application</td><td>8 February – 8 March 2026 (9 pm)</td></tr>
<tr><td>Correction window</td><td>10 – 12 March 2026</td></tr>
<tr><td>Exam</td><td>3 May 2026 (Sunday), 2:00 – 5:00 pm</td></tr>
<tr><td>Re-examination</td><td>21 June 2026 (Sunday), 2:00 – 5:15 pm (<a href="/neet/2026-re-exam">details</a>)</td></tr>
<tr><td>Answer key challenge (re-exam)</td><td>25 – 28 June 2026</td></tr>
<tr><td>OMR and response challenge (re-exam)</td><td>13 – 15 July 2026</td></tr>
</tbody></table>
${docFigure(DOCS.datesFees)}
<h2>What to do now</h2>
<p>The syllabus for 2027 will be the one NMC notifies; until then the <a href="/neet/syllabus">2026 syllabus</a> is the one to prepare from. Practise with <a href="/neet/pyq">every NEET paper from 2012 to 2026</a> as timed tests, and use the <a href="/neet/chapter-weightage">chapter weightage</a> to plan revision.</p>`;
  return shell({
    path: '/neet/exam-date',
    crumb: 'Exam date 2027',
    title: 'NEET 2027 exam date: expected schedule from NTA, registration, result | KiwiTeach',
    description:
      'NEET (UG) 2027 exam date status: not yet notified by NTA. NTA’s schedule: bulletin Feb 2027, registration Feb–Mar 2027, exam on the first Sunday of May (2 May 2027), result June 2027. Plus the full 2026 timeline.',
    body,
    faqs: EXAM_DATE_FAQS,
    sources: sources([
      ['NTA, NEET (UG) page (schedule)', NTA_NEET_PAGE],
      BULLETIN_SRC,
      ['NTA public notice, 15 May 2026 (re-examination)', NOTICE('20260516152513')],
    ]),
  });
}

// ---------------------------------------------------------------- 2026 re-exam

export const RE_EXAM_FAQS: Faq[] = [
  {
    q: 'When was the NEET 2026 re-exam?',
    a: 'On 21 June 2026 (Sunday), from 2:00 pm to 5:15 pm IST, including 15 minutes for formalities, in pen-and-paper mode in 13 languages.',
  },
  {
    q: 'Did candidates have to pay again for the re-exam?',
    a: 'No. NTA’s notice of 15 May 2026 says no fee would be charged, and NTA refunded the fee of the 3 May exam to candidates’ bank accounts.',
  },
  {
    q: 'Could candidates change their exam city or medium?',
    a: 'They could update their present address and choose two cities between 15 and 21 May 2026. The medium chosen in the application could not be changed.',
  },
  {
    q: 'Where can I practise the NEET 2026 papers?',
    a: 'Both 2026 papers, the 3 May paper and the 21 June re-exam, are on KiwiTeach as free timed tests with answers and explanations.',
  },
];

export function reExamPage(): string {
  const body = `<h1>NEET 2026 re-exam: what happened, dates and the paper</h1>
<div class="box"><p>NEET (UG) 2026 was first held on <strong>3 May 2026</strong>. Following an NTA press release of 12 May 2026, NTA held a <strong>re-examination on 21 June 2026 (Sunday), 2:00 to 5:15 pm</strong>, in pen-and-paper mode in 13 languages, with <strong>no fee</strong> charged. The 3 May exam fee was refunded.</p></div>
${docFigure(DOCS.reExam)}
<h2>Timeline from NTA’s notices</h2>
<table class="chap"><thead><tr><th>Date (2026)</th><th>What happened</th></tr></thead><tbody>
<tr><td>3 May</td><td>NEET (UG) 2026 held, 2:00 – 5:00 pm</td></tr>
<tr><td>12 May</td><td>NTA press release; public notice on refund of the exam fee</td></tr>
<tr><td>15 May</td><td>Public notice: re-examination on 21 June, 2:00 – 5:15 pm; address and city update open 15 – 21 May; no fee</td></tr>
<tr><td>22 – 27 May</td><td>Bank details collected for the fee refund (later reopened for corrections)</td></tr>
<tr><td>7 June</td><td>Advance intimation of exam city</td></tr>
<tr><td>14 June</td><td>Admit cards released</td></tr>
<tr><td>21 June</td><td>Re-examination held</td></tr>
<tr><td>25 – 28 June</td><td>Question papers (all four sets) and provisional answer keys published; answer key challenge</td></tr>
<tr><td>13 – 15 July</td><td>Scanned OMR sheets and recorded responses shown; response challenge</td></tr>
</tbody></table>
<h2>What changed for candidates</h2>
<ul>
<li>15 extra minutes (2:00 – 5:15 pm) for documents, verification and other formalities.</li>
<li>Exam cities could be re-chosen after updating the present address; the medium could not be changed.</li>
<li>Exam centres were allotted afresh by city, so a candidate’s centre could differ from 3 May.</li>
<li>No correction of other particulars was allowed.</li>
</ul>
${docFigure(DOCS.answerKey)}
<h2>Practise both 2026 papers</h2>
<p>KiwiTeach has <a href="/neet/pyq/2026">both NEET 2026 papers</a>, the 3 May paper and the 21 June re-exam, as free timed tests with the answer key and explanations, plus <a href="/neet/pyq/2026/physics">Physics</a>, <a href="/neet/pyq/2026/chemistry">Chemistry</a> and <a href="/neet/pyq/2026/biology">Biology</a> question pages.</p>`;
  return shell({
    path: '/neet/2026-re-exam',
    crumb: '2026 re-exam',
    title:
      'NEET 2026 re-exam (21 June 2026): timeline, answer key, paper with solutions | KiwiTeach',
    description:
      'NEET (UG) 2026 re-exam on 21 June 2026, 2:00–5:15 pm, from NTA’s notices: why and when it was announced, city update, no fee, admit card, answer key and OMR challenge dates, and the paper as a free test.',
    body,
    faqs: RE_EXAM_FAQS,
    sources: sources([
      ['NTA public notice, 15 May 2026: conduct of re-examination', NOTICE('20260516152513')],
      ['NTA FAQs on the NEET (UG) 2026 re-examination', NOTICE('20260516152301')],
      ['NTA public notice, 22 May 2026: fee refund', NOTICE('20260522222328')],
      ['NTA public notice, 25 June 2026: answer key challenge', NOTICE('20260625183832')],
      ['NTA public notice, 13 July 2026: OMR and responses', NOTICE('20260713193549')],
    ]),
  });
}

// ---------------------------------------------------------------- application form

export const APPLICATION_FAQS: Faq[] = [
  {
    q: 'What is the NEET application fee?',
    a: '₹1,700 for General, ₹1,600 for General-EWS and OBC-NCL, ₹1,000 for SC, ST, PwBD and third gender candidates, and ₹9,500 for a centre outside India (2026).',
  },
  {
    q: 'When is the NEET 2027 application form?',
    a: 'NTA’s NEET page says February–March 2027. In 2026 the window was 8 February to 8 March.',
  },
  {
    q: 'What photo size is needed for the NEET form?',
    a: 'A recent passport-size photo in JPG/JPEG of 10–200 KB, a signature of 10–100 KB, and finger and thumb impressions of 10–200 KB each (2026 rules). A live photo is also taken while filling the form.',
  },
];

export function applicationPage(): string {
  const body = `<h1>NEET application form: dates, fee, documents and steps</h1>
<div class="box"><p>The NEET (UG) form is filled <strong>online only at neet.nta.nic.in</strong>. In 2026 it was open <strong>8 February – 8 March</strong>, with corrections on 10 – 12 March. The fee is <strong>₹1,700</strong> (General), <strong>₹1,600</strong> (EWS, OBC-NCL) or <strong>₹1,000</strong> (SC, ST, PwBD, third gender). For 2027, NTA expects the window in <strong>February–March 2027</strong>.</p></div>
${docFigure(DOCS.datesFees)}
<h2>Three steps</h2>
<ol>
<li><strong>Register</strong> and note the system-generated application number.</li>
<li><strong>Fill the form</strong>: personal details, address, exam city choices, medium, educational qualifications; take a live photo and upload the scanned documents.</li>
<li><strong>Pay the fee</strong> by debit or credit card, net banking or UPI.</li>
</ol>
<h2>Uploads (2026 rules)</h2>
<table class="chap"><tbody>
<tr><td>Passport-size photo (taken after 1 January of the exam year)</td><td>JPG/JPEG, 10–200 KB</td></tr>
<tr><td>Signature</td><td>JPG/JPEG, 10–100 KB</td></tr>
<tr><td>Left and right hand fingers and thumb impressions</td><td>JPG/JPEG, 10–200 KB</td></tr>
<tr><td>Certificates (category, PwBD, citizenship, as applicable)</td><td>PDF/JPG, as specified</td></tr>
</tbody></table>
<p>NTA asks candidates to make sure their Aadhaar details (name, date of birth, gender, photo, address) are correct and current, and that any category or UDID certificate is valid.</p>
<h2>Before you apply</h2>
<p>Check the <a href="/neet/eligibility">eligibility rules</a> (age 17 by 31 December, Class 12 subjects). The medium of the paper cannot be changed after submission, and exam cities are limited to the state of the permanent or present address.</p>`;
  return shell({
    path: '/neet/application-form',
    crumb: 'Application form',
    title: 'NEET application form 2027: dates, fee, photo size, steps | KiwiTeach',
    description:
      'NEET (UG) application form from the NTA bulletin: online at neet.nta.nic.in, 2026 window 8 Feb–8 Mar, fee ₹1,700/₹1,600/₹1,000 (₹9,500 abroad), photo and signature sizes, three steps; 2027 expected Feb–Mar.',
    body,
    faqs: APPLICATION_FAQS,
    sources: sources([BULLETIN_SRC, ['NTA, NEET (UG) page (2027 schedule)', NTA_NEET_PAGE]]),
  });
}

// ---------------------------------------------------------------- admit card

export const ADMIT_CARD_FAQS: Faq[] = [
  {
    q: 'How do I download the NEET admit card?',
    a: 'From neet.nta.nic.in, by logging in with your application details. It is not sent by post and no duplicate is given at the centre.',
  },
  {
    q: 'What if my admit card has a mistake?',
    a: 'Contact the NTA helpline (10 am to 5 pm) or neetug2026@nta.ac.in, and still appear with the admit card you have; NTA corrects its records later.',
  },
];

export function admitCardPage(): string {
  const body = `<h1>NEET admit card: release, download and what to check</h1>
<div class="box"><p>The NEET (UG) admit card is <strong>downloaded from neet.nta.nic.in</strong>; it is not posted and no duplicate is given at the centre. For the 2026 re-exam it was released on <strong>14 June 2026</strong> for the exam on 21 June. Print it, paste your photo on it, and bring it with your photo ID.</p></div>
<h2>What to check on it</h2>
<ul>
<li>Your name, photo and signature, roll number, exam centre address, date and reporting time.</li>
<li>If any detail is wrong, call the NTA helpline (10 am – 5 pm) and appear with the card you have.</li>
<li>Do not alter or damage it; keep it after the exam for counselling.</li>
</ul>
<h2>What to bring with it</h2>
<p>A passport-size photo for the attendance sheet, a 4×6 inch colour photo on white background pasted on the proforma, and an original photo ID. See <a href="/neet/exam-day">exam-day rules</a> for timings, dress code and barred items.</p>
${docFigure(DOCS.examDay)}
<h2>Before the admit card: city intimation</h2>
<p>NTA first releases an advance city intimation slip so candidates can plan travel; for the 2026 re-exam this came on 7 June 2026.</p>`;
  return shell({
    path: '/neet/admit-card',
    crumb: 'Admit card',
    title: 'NEET admit card: release date, download, mistakes, what to bring | KiwiTeach',
    description:
      'NEET (UG) admit card from NTA’s rules: download from neet.nta.nic.in (not posted, no duplicate at the centre), what to check, what to do about a mistake, documents to bring; 2026 re-exam admit card 14 June 2026.',
    body,
    faqs: ADMIT_CARD_FAQS,
    sources: sources([
      BULLETIN_SRC,
      ['NTA notice, 14 June 2026: release of admit cards (re-exam)', NOTICE('20260614190141')],
      ['NTA notice, 7 June 2026: advance city intimation', NOTICE('20260607161730')],
    ]),
  });
}

// ---------------------------------------------------------------- answer key

export const ANSWER_KEY_FAQS: Faq[] = [
  {
    q: 'How much does it cost to challenge the NEET answer key?',
    a: '₹200 per question. The bulletin calls it non-refundable; for the 2026 re-exam NTA refunded it in full for accepted challenges.',
  },
  {
    q: 'Is there re-evaluation in NEET?',
    a: 'No. OMR sheets are machine-graded; instead NTA lets candidates challenge the answer key and their recorded responses before the result.',
  },
  {
    q: 'Where can I find answer keys of old NEET papers?',
    a: 'KiwiTeach has every NEET paper from 2012 to 2026 with the answer for each question and an explanation.',
  },
];

export function answerKeyPage(): string {
  const body = `<h1>NEET answer key: provisional key, challenge and final key</h1>
<div class="box"><p>After the exam NTA publishes a <strong>provisional answer key</strong> on neet.nta.nic.in. Candidates can challenge it online for <strong>₹200 per question</strong>; subject experts review the challenges and an accepted change applies to everyone. The <strong>final key</strong> is used for the result. For the 2026 re-exam the challenge ran <strong>25 – 28 June 2026</strong>.</p></div>
${docFigure(DOCS.answerKey)}
<h2>How it works</h2>
<ol>
<li>NTA uploads the question papers and provisional keys.</li>
<li>Candidates challenge online within the window, under their own question paper series code, paying ₹200 per question.</li>
<li>Experts review each challenge; if accepted, the key is corrected for all candidates and all sets.</li>
<li>The final key is published before the result and is not open to further challenge.</li>
</ol>
<h2>OMR sheet and recorded responses</h2>
<p>NTA also shows each candidate’s scanned OMR sheet and recorded responses; a response can be challenged for ₹200 (non-refundable). For the 2026 re-exam this was 13 – 15 July 2026.</p>
${docFigure(DOCS.omr)}
<h2>Answer keys of past papers</h2>
<p>Every <a href="/neet/pyq">NEET paper from 2012 to 2026</a> on KiwiTeach shows the answer and a teacher-friendly explanation for each question, by year, <a href="/neet/pyq/physics">by chapter</a> and as timed tests.</p>`;
  return shell({
    path: '/neet/answer-key',
    crumb: 'Answer key',
    title: 'NEET answer key: provisional key, how to challenge (₹200), final key | KiwiTeach',
    description:
      'How the NEET (UG) answer key works, from NTA’s bulletin and notices: provisional key, ₹200 challenge per question, expert review, final key; OMR response challenge; 2026 re-exam dates. Plus keys for every paper since 2012.',
    body,
    faqs: ANSWER_KEY_FAQS,
    sources: sources([
      BULLETIN_SRC,
      ['NTA public notice, 25 June 2026: answer key challenge', NOTICE('20260625183832')],
      ['NTA public notice, 13 July 2026: OMR and responses', NOTICE('20260713193549')],
    ]),
  });
}

// ---------------------------------------------------------------- result

export const RESULT_FAQS: Faq[] = [
  {
    q: 'Where is the NEET result published?',
    a: 'On neet.nta.nic.in, where candidates download their score cards. NTA also prepares the All India Rank list for counselling.',
  },
  {
    q: 'How are ties in NEET rank broken?',
    a: 'By higher Biology marks, then Chemistry, then Physics, then fewer wrong answers per right answer overall and by subject, and finally a random draw overseen by an expert committee.',
  },
  {
    q: 'What is the NEET qualifying percentile?',
    a: '50th for General and EWS, 40th for SC, ST and OBC-NCL, 45th for PwBD General/EWS and 40th for PwBD SC/ST/OBC-NCL.',
  },
];

export function resultPage(): string {
  const body = `<h1>NEET result: score card, All India Rank and what comes next</h1>
<div class="box"><p>NTA declares the NEET (UG) result on <strong>neet.nta.nic.in</strong> after the final answer key; candidates download their <strong>score card</strong>. NTA prepares the <strong>All India Rank</strong> list; to qualify you need at least the <strong>50th percentile</strong> (40th for SC, ST and OBC-NCL). There is <strong>no re-evaluation</strong>. NTA expects the 2027 result in June 2027.</p></div>
<h2>Steps after the exam</h2>
<ol>
<li>Provisional <a href="/neet/answer-key">answer key</a> and challenge</li>
<li>OMR sheet and recorded-response challenge</li>
<li>Final answer key</li>
<li>Result and score card on neet.nta.nic.in</li>
<li>Counselling: MCC for 15% All India Quota and central institutions, state authorities for state quota seats</li>
</ol>
<h2>Qualifying percentile</h2>
<table class="chap"><thead><tr><th>Category</th><th>Minimum percentile</th></tr></thead><tbody>
<tr><td>General (UR), General-EWS</td><td>50th</td></tr>
<tr><td>SC, ST, OBC-NCL</td><td>40th</td></tr>
<tr><td>PwBD: UR, General-EWS</td><td>45th</td></tr>
<tr><td>PwBD: SC, ST, OBC-NCL</td><td>40th</td></tr>
</tbody></table>
<p>The percentile is worked out from the highest marks in the All India merit list; the cut-off marks for each category are published with the result. The Government may lower the cut-off for a year if too few candidates qualify.</p>
<h2>Ties</h2>
<p>Equal marks are separated by higher Biology marks, then Chemistry, then Physics; then a lower ratio of wrong to right answers overall, then in Biology, Chemistry and Physics; then a random draw overseen by an expert committee.</p>
<h2>Who else uses the result</h2>
<p>Besides MBBS, BDS and AYUSH courses, the NEET result is used for B.Sc. (Hons) Nursing, the 15% VCI quota in BVSc &amp; AH, and Military Nursing Service B.Sc. Nursing shortlisting.</p>`;
  return shell({
    path: '/neet/result',
    crumb: 'Result',
    title: 'NEET result: score card, All India Rank, qualifying percentile, tie-break | KiwiTeach',
    description:
      'How the NEET (UG) result works, from the NTA bulletin: final key, score card on neet.nta.nic.in, All India Rank, qualifying percentile (50th; 40th reserved; 45th PwBD), no re-evaluation, tie-break order, counselling.',
    body,
    faqs: RESULT_FAQS,
    sources: sources([BULLETIN_SRC, ['NTA, NEET (UG) page (2027 schedule)', NTA_NEET_PAGE]]),
  });
}

// ---------------------------------------------------------------- what is NEET

export const WHAT_IS_FAQS: Faq[] = [
  {
    q: 'What is the full form of NEET?',
    a: 'National Eligibility cum Entrance Test (Undergraduate), NEET (UG).',
  },
  {
    q: 'Who conducts NEET?',
    a: 'The National Testing Agency (NTA), an autonomous body under the Ministry of Education, as notified by the National Medical Commission (NMC).',
  },
  {
    q: 'Which courses need NEET?',
    a: 'MBBS, BDS, BAMS, BSMS, BUMS, BHMS and B.Sc. Nursing in India; Indian citizens and OCI cardholders who want to study medicine abroad also need to qualify NEET.',
  },
];

export function whatIsNeetPage(): string {
  const body = `<h1>What is NEET? The medical entrance exam in one page</h1>
<div class="box"><p><strong>NEET (UG)</strong>, the National Eligibility cum Entrance Test, is the single entrance exam for <strong>MBBS, BDS, AYUSH (BAMS, BSMS, BUMS, BHMS) and B.Sc. Nursing</strong> in India. It is conducted by the <strong>National Testing Agency</strong> once a year, in pen-and-paper mode, with <strong>180 questions in 3 hours</strong> from Physics, Chemistry and Biology.</p></div>
<h2>NEET at a glance</h2>
<table class="chap"><tbody>
<tr><td>Conducted by</td><td>National Testing Agency (NTA), Ministry of Education</td></tr>
<tr><td>Courses</td><td>MBBS, BDS, BAMS, BSMS, BUMS, BHMS, B.Sc. Nursing; also used for some veterinary and nursing seats</td></tr>
<tr><td>Paper</td><td>180 compulsory MCQs: Physics 45, Chemistry 45, Biology 90; 720 marks; +4/−1 (<a href="/neet/exam-pattern">pattern</a>)</td></tr>
<tr><td>Mode and time</td><td>Pen and paper (OMR), one shift, 3 hours, usually the first Sunday of May (<a href="/neet/exam-date">2027 date</a>)</td></tr>
<tr><td>Syllabus</td><td>Notified by NMC: Physics 20 units, Chemistry 20, Biology 10 (<a href="/neet/syllabus">syllabus</a>)</td></tr>
<tr><td>Eligibility</td><td>17 by 31 December of the exam year, no upper age limit, Class 12 with Physics, Chemistry, Biology/Biotechnology and English (<a href="/neet/eligibility">eligibility</a>)</td></tr>
<tr><td>Languages</td><td>13: English, Hindi, Assamese, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu, Urdu</td></tr>
<tr><td>Result</td><td>Score card and All India Rank on neet.nta.nic.in; counselling by MCC and the states (<a href="/neet/result">result</a>)</td></tr>
</tbody></table>
${docFigure(DOCS.pattern)}
<h2>A short history</h2>
<p>NEET replaced the All India Pre-Medical Test (AIPMT) and state medical entrance tests. KiwiTeach has <a href="/neet/pyq">every paper from the 2012 AIPMT to NEET 2026</a>, including the 2026 re-exam, as free timed tests with explanations.</p>
<h2>Start preparing</h2>
<p>Read the <a href="/neet/syllabus">syllabus</a>, see which chapters carry the most questions in the <a href="/neet/chapter-weightage">chapter weightage</a>, and practise <a href="/neet/pyq/physics">chapter-wise past questions</a>.</p>`;
  return shell({
    path: '/neet/what-is-neet',
    crumb: 'What is NEET',
    title: 'What is NEET? Full form, who conducts it, courses, pattern, eligibility | KiwiTeach',
    description:
      'NEET (UG) explained from NTA’s bulletin: National Eligibility cum Entrance Test for MBBS, BDS, AYUSH and nursing; conducted by NTA; 180 MCQs in 3 hours, 720 marks; eligibility, syllabus, languages and result.',
    body,
    faqs: WHAT_IS_FAQS,
    sources: sources([BULLETIN_SRC, ['NTA, NEET (UG) page', NTA_NEET_PAGE]]),
    hindi: '/hi/neet/what-is-neet',
  });
}
