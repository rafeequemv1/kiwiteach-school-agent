/** Extracted from LandingPage.tsx (module-level helpers; no component state). */
import { ClipboardList, Target, Zap } from 'lucide-react';
import {
  type LandingMarketingTab,
  NEET_PYQ_YEAR_END,
  NEET_PYQ_YEAR_START,
} from './marketingRoutes';

export const NEET_PYQ_YEAR_LINKS = Array.from(
  { length: NEET_PYQ_YEAR_END - NEET_PYQ_YEAR_START + 1 },
  (_, index) => NEET_PYQ_YEAR_END - index,
);

export const PUBLIC_BLOG_LINKS = [
  { label: 'Free NEET mock tests online', slug: 'neet-mock-tests' },
  { label: 'IISER mock tests guide', slug: 'iiser-mock-tests' },
  { label: 'AI as copilot, not autopilot', slug: 'ai-as-copilot-not-autopilot' },
  { label: 'Designing assessments that teach', slug: 'designing-assessments-that-teach' },
  { label: 'OMR without the anxiety', slug: 'omr-without-the-anxiety' },
  { label: 'AI tools for teacher quizzes', slug: 'ai-tools-for-teacher-quizzes' },
  { label: 'Republic Day activities and quiz', slug: 'republic-day-activities-for-school' },
  { label: 'How to make a question paper', slug: 'how-to-make-a-question-paper' },
  { label: 'How to write a rubric', slug: 'how-to-write-a-rubric' },
  { label: 'Times tables tricks', slug: 'times-tables-tricks' },
  { label: 'Learning corners in a large classroom', slug: 'learning-corners-in-large-classrooms' },
  {
    label: 'National Science Day experiments and quiz',
    slug: 'national-science-day-experiments-and-quiz',
  },
  { label: 'Classroom games with no materials', slug: 'classroom-games-no-materials' },
  {
    label: 'Indian and international place value',
    slug: 'indian-and-international-place-value-system',
  },
  { label: 'Board exam revision timetable', slug: 'board-exam-revision-timetable' },
  { label: 'Prime and composite numbers', slug: 'prime-and-composite-numbers-class-6' },
  { label: 'How to make flashcards', slug: 'how-to-make-flashcards' },
  { label: 'How to make a crossword puzzle', slug: 'how-to-make-a-crossword-puzzle' },
];

export const HERO_FLOATING_INSIGHTS = [
  {
    title: 'NEET-style paper, ready to assign',
    subtitle:
      'Syllabus-tight topics + your Easy/Med/Hard mix. One click from “we taught this” to “sit the mock.”',
    Icon: ClipboardList,
  },
  {
    title: 'See weak spots before the next mock',
    subtitle:
      'Know where the batch wobbled. Fix concepts in class instead of guessing from a pile of answer keys.',
    Icon: Target,
  },
  {
    title: 'Reclaim your evenings',
    subtitle: 'Less copy-paste, fewer midnight MCQ marathons. Generate, skim, ship, then go home.',
    Icon: Zap,
  },
] as const;

/** Product family shown under the "Products" nav dropdown (desktop) and as plain links in the mobile drawer. */
export const LANDING_PRODUCT_NAV_ITEMS: ReadonlyArray<{
  id: 'kiwiscan' | 'kiwitable';
  label: string;
  hint: string;
}> = [
  { id: 'kiwiscan', label: 'KiwiScan', hint: 'OMR scanner app' },
  { id: 'kiwitable', label: 'KiwiTable', hint: 'School timetable & substitution' },
];

export const TRUST_PAGE_CONTENT: Record<
  Extract<LandingMarketingTab, 'about' | 'contact' | 'team' | 'editorial' | 'html-sitemap'>,
  {
    label: string;
    title: string;
    description: string;
    sections: Array<{ title: string; body: string }>;
  }
> = {
  about: {
    label: 'About Us',
    title: 'About KiwiTeach',
    description:
      'KiwiTeach Learning builds practical AI tools for teachers, schools, and coaching centres that need faster lesson planning, better assessments, and clearer student feedback.',
    sections: [
      {
        title: 'Parent Company',
        body: 'KiwiTeach is operated by KiwiTeach Learning, the business entity behind the education platform for teachers, schools, and coaching centres in India.',
      },
      {
        title: 'Our Story',
        body: 'KiwiTeach started from a simple classroom problem: teachers spend too much time preparing materials that should be easier to create, review, and reuse.',
      },
      {
        title: 'Who We Are',
        body: 'We are educators, product builders, and AI toolmakers focused on reducing repetitive work for teachers while keeping teacher judgment at the centre.',
      },
      {
        title: 'What We Do',
        body: 'We help educators create lesson plans, quizzes, question papers, NEET-style practice tests, and feedback workflows without repetitive formatting or manual prep.',
      },
      {
        title: 'Trusted Source Statement',
        body: 'KiwiTeach content and product guidance are written to be practical, transparent, and teacher-reviewed for clarity, classroom usefulness, and responsible claims.',
      },
    ],
  },
  contact: {
    label: 'Contact Us',
    title: 'Contact KiwiTeach',
    description:
      'Reach KiwiTeach for product questions, support, partnerships, school onboarding, or billing help.',
    sections: [
      {
        title: 'Email',
        body: 'Write to kiwiteachonline@gmail.com for product support, school onboarding, partnerships, or billing questions.',
      },
      {
        title: 'Phone',
        body: 'Call +91 75599 81999 for business and institute enquiries during India business hours.',
      },
    ],
  },
  team: {
    label: 'Authors and Team',
    title: 'KiwiTeach Team',
    description:
      'Meet the team building KiwiTeach and writing practical guidance for teachers using AI in assessment and lesson workflows.',
    sections: [
      {
        title: 'Founders',
        body: 'KiwiTeach is led by educators and builders focused on reducing teacher workload while preserving teacher judgment in classroom and exam preparation.',
      },
      {
        title: 'Authors',
        body: 'KiwiTeach articles and product guidance are reviewed for clarity, classroom usefulness, and alignment with the way schools and coaching centres prepare students.',
      },
    ],
  },
  editorial: {
    label: 'Editorial Guidelines',
    title: 'Editorial Guidelines',
    description:
      'How KiwiTeach writes and reviews educational content, blog posts, product guidance, and SEO resources for teachers.',
    sections: [
      {
        title: 'Accuracy and usefulness',
        body: 'Content should be practical, specific, and useful for teachers. We avoid inflated claims and update content when product workflows or exam-prep guidance changes.',
      },
      {
        title: 'AI-assisted writing',
        body: 'AI may help draft or organise content, but human review is required for clarity, tone, factual accuracy, and classroom relevance before publication.',
      },
    ],
  },
  'html-sitemap': {
    label: 'HTML Sitemap',
    title: 'KiwiTeach HTML Sitemap',
    description:
      'Browse the main public KiwiTeach pages for teachers, NEET preparation, pricing, company information, and policies.',
    sections: [
      {
        title: 'Main pages',
        body: 'Home, Features, NEET Test Prep, NEET PYQ, Pricing, Blog, About Us, Contact Us, Team, Privacy Policy, Terms of Service, and Editorial Guidelines.',
      },
      {
        title: 'NEET PYQ pages',
        body: 'Year-wise NEET PYQ pages are available from 2011 to 2026 so students and teachers can open specific previous year question practice pages.',
      },
    ],
  },
};
