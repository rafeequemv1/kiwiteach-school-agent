import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@kiwiteach/shared/contact';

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
      'The KiwiTeach NEET PYQ section has one page for every NEET year from 2012 to 2026. Anyone can attend the first 10 questions of a year’s previous-year question paper online; students and teachers sign in to attend the rest and review the answers. A year whose questions are not uploaded yet says so on its page.',
    faqs: [
      {
        question: 'Which NEET years are available?',
        answer:
          'There is a page for every NEET year from 2012 to 2026. Years whose questions have not been uploaded yet show a coming-soon note instead of a test.',
      },
      {
        question: 'How do I attend a NEET PYQ paper online?',
        answer:
          'Open the year’s page and press Start test. The first 10 questions open straight away; sign in with Google or an email code to attend the rest. After you submit you can review each question with the correct answer.',
      },
      {
        question: 'Can teachers use the NEET PYQs with their classes?',
        answer:
          'Yes. Teachers and coaching teams use the year pages to plan PYQ sessions, revision assignments and year-wise performance review.',
      },
    ],
  },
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
