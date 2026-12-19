import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@kiwiteach/shared/contact';
import { BROCHURE, IAT_CHECKED, IAT_PAPER_YEARS, NEXT_IAT } from '@kiwiteach/shared/iat';

/**
 * Answer-ready copy for the key public pages: a one-paragraph definition near
 * the top and a short FAQ. The same text is shown on the page (React's
 * FaqSection and the pre-rendered HTML that crawlers read without
 * JavaScript) and sent as FAQPage structured data by the build
 * (seo/staticGraphPlugin.ts). scripts/check-seo-canonicals.mjs fails when a
 * pre-rendered page and this file disagree, and when a price here is not the
 * price in packages/shared/src/plans.ts.
 *
 * Only facts the site already states: no numbers, customers or outcomes that
 * the product does not show. The product pages' FAQs live in
 * features/landing/products/productContent.ts.
 */
export interface PageFaq {
  question: string;
  answer: string;
}

export interface PageAnswers {
  definition: string;
  /** The FAQ section's heading. */
  faqTitle: string;
  faqs: readonly PageFaq[];
}

export const KIWITEACH_DEFINITION =
  'KiwiTeach is an AI teaching and assessment platform for teachers, schools and coaching centres in India. Teachers use it to plan lessons, build NEET-style and class tests from a question bank, print papers with answer keys and OMR sheets or run them as timed online exams, and see how each class and student is doing. It is made by KiwiTeach Learning in Kerala, India.';

const PRICES =
  'Starter is free for individual teachers getting started with a single class. Pro costs ₹1,999 a month or ₹19,999 a year and is for institutes running online exams, student rosters and test series. Enterprise is priced on request for large chains that need a custom rollout and dedicated support.';

/*
 * The IISER hub and the IAT past-papers page. Exam facts come from
 * @kiwiteach/shared/iat (the official IAT 2026 brochure and
 * iiseradmission.in); paper facts are our own papers.
 */
const IAT = BROCHURE;
const IAT_TOTAL = IAT.questionsPerSubject * IAT.subjects.length;
const IAT_MARKS = IAT_TOTAL * IAT.marks.correct;
const andList = (xs: readonly string[]) => `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
const IAT_FIRST = IAT_PAPER_YEARS[0];
const IAT_LAST = IAT_PAPER_YEARS[IAT_PAPER_YEARS.length - 1];

export const IISER_ANSWERS: Readonly<Record<string, PageAnswers>> = {
  '/iiser': {
    faqTitle: 'Questions about IISER and the IAT exam',
    definition: `The IISER Aptitude Test (IAT) is the entrance exam for the BS-MS, BS and B.Tech programmes of the seven Indian Institutes of Science Education and Research (IISERs): ${andList(IAT.institutes)}. IAT ${IAT.year} had ${IAT_TOTAL} multiple-choice questions, ${IAT.questionsPerSubject} each in ${andList(IAT.subjects)}, in 3 hours, for ${IAT_MARKS} marks. IAT ${NEXT_IAT.year} is on ${NEXT_IAT.examDate}. KiwiTeach has the IAT papers from ${IAT_FIRST} to ${IAT_LAST} as timed online tests with answers and explanations.`,
    faqs: [
      {
        question: 'What is the full form of IISER?',
        answer: `IISER stands for Indian Institute of Science Education and Research. There are seven IISERs, at ${andList(IAT.institutes)}, set up by the Government of India to combine science education with research.`,
      },
      {
        question: 'What is the full form of IAT?',
        answer:
          'IAT stands for IISER Aptitude Test, the entrance exam that the IISERs’ Joint Admissions Committee holds each year.',
      },
      {
        question: 'What is the IAT exam for?',
        answer: `Admission to the IISERs’ 5-year BS-MS (Dual Degree), 4-year BS and 4-year B.Tech programmes; for ${IAT.year} it was the only way into an IISER. The IAT ${IAT.year} rank was also used by IISc Bengaluru (BS Research), IIT Madras (BS), IIT Guwahati (BS in Biomedical Science and Engineering), IACS Kolkata (BS-MS) and IIEST Shibpur (BS-MS), which candidates apply to separately.`,
      },
      {
        question: `When is IAT ${NEXT_IAT.year}?`,
        answer: `On ${NEXT_IAT.examDate}, as a computer-based test, according to iiseradmission.in. The IAT ${NEXT_IAT.year} brochure, with the registration dates, is not out yet (checked ${IAT_CHECKED}).`,
      },
      {
        question: 'Who can take the IAT?',
        answer: `Under the IAT ${IAT.year} rules: ${IAT.eligibility}`,
      },
    ],
  },
  '/iiser/pyq': {
    faqTitle: 'Questions about IISER IAT previous year papers',
    definition:
      'KiwiTeach has the IISER Aptitude Test (IAT) previous year question papers for 2017, 2018, 2019 and 2021 to 2025: eight full papers of 60 questions each (480 questions), every question with its answer and an explanation. Anyone can attend the first 10 questions of a paper online; sign in free to attend the whole paper as a timed test, see every answer and download the paper as a PDF.',
    faqs: [
      {
        question: 'What does the IAT question paper look like?',
        answer: `${IAT_TOTAL} multiple-choice questions with one correct answer each, ${IAT.questionsPerSubject} in each of ${andList(IAT.subjects)}, to be done in 3 hours: +${IAT.marks.correct} for a correct answer, −${Math.abs(IAT.marks.wrong)} for a wrong one, 0 if left blank, ${IAT_MARKS} marks in all. Every paper we have, ${IAT_FIRST} to ${IAT_LAST}, has this four-subject split.`,
      },
      {
        question: 'Whose answers and explanations are these?',
        answer:
          'The explanations are written by KiwiTeach. Answers to the 2023, 2024 and 2025 papers follow the official IISER answer key; for older papers, where no key was published, every question was solved twice independently. Where a question was faulty, its explanation starts with a note saying how the answer was settled.',
      },
      {
        question: 'Which years are available?',
        answer:
          '2017, 2018, 2019, 2021, 2022, 2023, 2024 and 2025. We do not have a 2020 paper, and the 2026 paper is not on the site yet.',
      },
      {
        question: 'Can I use these as IISER sample papers?',
        answer:
          'Yes. They are the real IAT papers of earlier years, with the same 60-question, four-subject split as IAT 2026, so they work as full sample papers. Each one runs as a 3-hour timed test with +4 / −1 marking and a score at the end.',
      },
      {
        question: 'Can I download the IAT question papers as PDF?',
        answer:
          'Yes. Sign in (free for students) and use the PDF button beside Start test to view or download each year’s paper.',
      },
    ],
  },
};

export const PAGE_ANSWERS: Readonly<Record<string, PageAnswers>> = {
  '/': {
    faqTitle: 'Questions about KiwiTeach',
    definition: KIWITEACH_DEFINITION,
    faqs: [
      { question: 'What is KiwiTeach?', answer: KIWITEACH_DEFINITION },
      {
        question: 'Who is KiwiTeach for?',
        answer:
          'KiwiTeach is built for NEET and board-science teachers in schools and coaching centres in India, the school admins who run them, and their students, who take assigned tests and practise on the web or on the KiwiTeach student app.',
      },
      {
        question: 'How much does KiwiTeach cost?',
        answer: `KiwiTeach has three plans. ${PRICES}`,
      },
      {
        question: 'What other products does KiwiTeach make?',
        answer:
          'KiwiScan is an OMR answer-sheet scanner app that grades printed bubble sheets with a phone camera, offline. KiwiTable is a school timetable and substitution app that generates a clash-free timetable and suggests fair substitutes when teachers are absent.',
      },
      {
        question: 'How do I contact KiwiTeach?',
        answer: `Email ${SUPPORT_EMAIL} or call ${SUPPORT_PHONE} during India business hours.`,
      },
    ],
  },
  '/features': {
    faqTitle: 'Questions about KiwiTeach features',
    definition:
      'KiwiTeach brings lesson planning, test creation from a question bank, printable papers with OMR sheets, online exams, student practice and class reports into one web app for teachers. Students take their assigned tests and practise on the web or on the KiwiTeach student app.',
    faqs: [
      {
        question: 'What can teachers do with KiwiTeach?',
        answer:
          'Teachers draft lesson plans from their chapters, generate NEET-style papers from the question bank with the Easy / Medium / Hard mix they want, print them with answer keys and OMR sheets or schedule them as online exams, and follow class and student results without spreadsheets.',
      },
      {
        question: 'Does KiwiTeach have an AI assistant?',
        answer:
          'Yes. School Agent is a teaching assistant in chat. Describe what you need in plain language and it drafts lesson notes, practice sets and follow-up work from the class, subject and chapter you pick. You review and edit the draft before students see it.',
      },
      {
        question: 'What do students get?',
        answer:
          'Students take assigned online exams with a timer, question palette and autosave, practise multi-chapter mocks from the question bank and NEET previous-year papers, and see their score with a question-by-question review right after a session.',
      },
      {
        question: 'Can a whole school or coaching centre use one account?',
        answer:
          'Yes. Several teachers, batches and centres can work under one institute, each person sees only what their role needs, and the platform can carry the institute’s own logo and colours.',
      },
      {
        question: 'How do people sign in?',
        answer:
          'With a one-time code sent by email, or with Google. Each school’s data is kept separate from every other school’s.',
      },
    ],
  },
  '/neet': {
    faqTitle: 'Questions about NEET on KiwiTeach',
    definition:
      'The KiwiTeach NEET hub brings everything for NEET into one place: real NEET past papers from 2012 to 2026 to attend as timed online tests, NEET mock tests, NEET articles, and the exam pattern and marking scheme.',
    faqs: [
      {
        question: 'What is the NEET exam pattern?',
        answer:
          'NEET UG has 180 compulsory questions in 3 hours: 45 Physics, 45 Chemistry and 90 Biology (45 Botany and 45 Zoology). A correct answer gets 4 marks and a wrong answer loses 1 mark, for a total of 720 marks.',
      },
      {
        question: 'Can I attend NEET past papers for free?',
        answer:
          'Yes. The first 10 questions of every paper open without signing in. Sign in with Google or an email code to attend the rest of the paper and see your score.',
      },
      {
        question: 'Are the past papers timed like the real exam?',
        answer:
          'Yes. Each paper runs as a full-screen timed test with a question palette, mark for review and the same +4 / -1 marking, then shows your score by subject and lets you review every answer.',
      },
    ],
  },
  '/neet/test-prep': {
    faqTitle: 'Questions about NEET test prep on KiwiTeach',
    definition:
      'KiwiTeach NEET test prep is a set of tools for NEET coaching teachers: choose the chapters you have taught, set the Easy / Medium / Hard balance, and generate a NEET-style paper from the question bank, then print it with an answer key and OMR sheet or run it as a timed online exam for your batch.',
    faqs: [
      {
        question: 'Can I choose the chapters and the difficulty of a NEET paper?',
        answer:
          'Yes. Pick class, subject and chapters, set the Easy / Medium / Hard balance, and generate a full paper in a few clicks. You can preview and change it before it goes to students.',
      },
      {
        question: 'Can the same paper be printed and run online?',
        answer:
          'Yes. Export a clean PDF with an answer key and a matching OMR sheet for a classroom test, or schedule the paper as a timed online exam with a question palette and autosave.',
      },
      {
        question: 'Do biology papers include figures?',
        answer:
          'Yes. Papers forged from the question bank can include figures for biology chapters, so students practise with diagrams as well as text.',
      },
      {
        question: 'Will my batch see the same questions again?',
        answer:
          'KiwiTeach remembers which questions a class has already seen, so new mocks avoid repeating them.',
      },
    ],
  },
  '/neet/pyq': {
    faqTitle: 'Questions about NEET PYQ practice',
    definition:
      'KiwiTeach’s NEET PYQ archive has every NEET (UG) paper from 2012 to 2026 in full: 3,100 questions with answers and explanations, sorted by year and into 80 NCERT chapters. Anyone can attend the first 10 questions of any paper as a timed test; sign in free to attend the rest. The 2026 page has both the 3 May paper, which NTA cancelled, and the 21 June re-examination.',
    faqs: [
      {
        question: 'Which NEET years are available?',
        answer:
          'Every NEET (UG) paper from 2012 to 2026, in full: 3,100 questions. 2012 has both the AIPMT Preliminary and Mains papers, and 2026 has the 3 May paper (later cancelled by NTA) and the 21 June re-examination.',
      },
      {
        question: 'How do I attend a NEET PYQ paper online?',
        answer:
          'Open the year’s page and press Start test. The first 10 questions open straight away; sign in with Google or an email code to attend the rest. After you submit you can review each question with the correct answer.',
      },
      {
        question: 'Are NEET PYQs available chapter-wise?',
        answer:
          'Yes. Physics (737), Chemistry (678), Botany (655) and Zoology (759) questions are sorted into 80 NCERT chapters. Each chapter page lists every question asked on it with answers, and links a timed chapter test. Questions on topics removed from the syllabus in 2024 are listed on the deleted-syllabus page.',
      },
      {
        question: 'Can I download NEET previous year papers as PDF?',
        answer:
          'Yes. Every year has a PDF button that opens the paper as a two-column PDF with the answer key, ready to download or print.',
      },
      {
        question: 'Can teachers use the NEET PYQs with their classes?',
        answer:
          'Yes. Teachers and coaching teams use the year pages to plan PYQ sessions, revision assignments and year-wise performance review.',
      },
    ],
  },
  ...IISER_ANSWERS,
  '/pricing': {
    faqTitle: 'Questions about KiwiTeach pricing',
    definition: `KiwiTeach has three plans, priced in Indian rupees. ${PRICES}`,
    faqs: [
      {
        question: 'Is there a free plan?',
        answer:
          'Yes. The Starter plan is free and includes core question bank access, a limited number of test generations a month, community support and a single teacher workspace.',
      },
      {
        question: 'What does the Pro plan cost and include?',
        answer:
          'Pro costs ₹1,999 a month or ₹19,999 a year. It includes unlimited paper tests and scheduling, online exams with proctoring basics, student profiles and classes, OMR and performance reports, and email support.',
      },
      {
        question: 'What is the Enterprise plan?',
        answer:
          'Enterprise is for large chains. It includes everything in Pro plus custom integrations and SLAs, onboarding and training, and a dedicated success manager. The price is agreed with us.',
      },
      {
        question: 'How do I change my plan?',
        answer: `A school’s owner or admin manages the plan under Settings, Plan & billing in the app. For Enterprise or any billing question, write to ${SUPPORT_EMAIL}.`,
      },
    ],
  },
};
