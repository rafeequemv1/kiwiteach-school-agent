/** Extracted from LandingPage.tsx (module-level helpers; no component state). */
import { SUPPORT_EMAIL as LANDING_CONTACT_EMAIL } from '@kiwiteach/shared/contact';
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

/** Journal articles linked from the HTML sitemap page; empty until new posts are published. */
export const PUBLIC_BLOG_LINKS: Array<{ label: string; slug: string }> = [];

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
      'KiwiTeach helps students prepare for NEET and the IISER Aptitude Test with every real past paper, answers and explanations, and gives teachers, schools and coaching centres the tools to build and run tests. It was founded by two IISER graduates.',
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
        body: `Write to ${LANDING_CONTACT_EMAIL} for product support, school onboarding, partnerships, or billing questions.`,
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
      'The people behind KiwiTeach: founded by IISER alumni Rafeeque Mavoor and Favaz Kozhikkoden, building NEET and IISER exam prep for students and test tools for teachers.',
    sections: [
      {
        title: 'Who writes and checks our content',
        body: 'KiwiTeach was founded by Rafeeque Mavoor (IISER Thiruvananthapuram) and Favaz Kozhikkoden (IISER Pune). Exam facts on the site come only from official sources such as NTA, NMC, MCC and the IISER admissions site, each linked with the date it was checked.',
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
        body: 'Year-wise NEET PYQ pages are available from 2012 to 2026 so students and teachers can open specific previous year question practice pages.',
      },
    ],
  },
};
