import {
  getAbsoluteSiteUrl,
  HOME_DESCRIPTION,
  HOME_KEYWORDS,
  SITE_NAME,
  SITE_TAGLINE,
} from '../../seo/siteConfig';
import {
  type LandingMarketingTab,
  pathForIiserPyqYear,
  pathForMarketingTab,
  pathForMockTests,
  pathForNeetPyqYear,
} from './marketingRoutes';
import { KIWISCAN_SEO, KIWITABLE_SEO } from './products/productContent';

const NEET_DESCRIPTION =
  'NEET previous year question practice for 2012-2026: choose a PYQ year and attend the paper online with KiwiTeach.';

const TEST_PREP_DESCRIPTION =
  'For teachers who run test series: pick chapters, balance difficulty, generate papers fast, and run secure online exams or print-ready sets for your NEET batch.';

const PRICING_DESCRIPTION =
  'Simple KiwiTeach plans for teachers and teams: test generation, online exams, and question workflows. Pay only for what your classroom needs.';

const BLOG_INDEX_DESCRIPTION =
  'The KiwiTeach journal for teachers: new articles on assessment design, AI-assisted quiz workflows, OMR practice and classroom routines are on the way.';

const PRIVACY_DESCRIPTION =
  'How KiwiTeach collects, uses, and protects data for schools and teachers in India. Draft policy — replace with counsel-approved text before relying on it.';

const TERMS_DESCRIPTION =
  'Terms of use for the KiwiTeach teaching, assessment, and exam platform. Draft terms — replace with counsel-approved text before relying on them.';

const ABOUT_DESCRIPTION =
  'Learn about KiwiTeach, the AI teaching platform for lesson planning, assessments, NEET practice, and student feedback.';

const CONTACT_DESCRIPTION =
  'Contact KiwiTeach for product support, school onboarding, partnerships, billing, and institute enquiries.';

const TEAM_DESCRIPTION =
  'Meet the KiwiTeach team and authors behind practical AI teaching, assessment, and NEET preparation resources.';

const EDITORIAL_DESCRIPTION =
  'KiwiTeach editorial guidelines for accurate, useful, human-reviewed education content and AI-assisted teaching resources.';

const FEATURES_DESCRIPTION =
  'See what KiwiTeach does for teachers, students, and schools: lesson planning, test creation, online exams, mock practice, OMR, and student mobile app — in plain language.';

const MOCK_TESTS_DESCRIPTION =
  'Free NEET full mock tests online: 180 real NEET questions from 2012–2026 in the current pattern (45 each in Physics, Chemistry, Botany, Zoology), 3 hours, +4/−1 marking, answers and explanations.';

const HTML_SITEMAP_DESCRIPTION =
  'Browse the public KiwiTeach HTML sitemap for product, NEET PYQ, company, policy, and editorial pages.';

/** Title, description, keywords and canonical URL for a marketing tab (null for blog posts). */
export function buildLandingSeoPack(
  activeTab: LandingMarketingTab,
  neetPyqYear: number | null,
  mockDbSlug: string | null,
  mockTestId: string | null,
) {
  if (activeTab === 'blog-post') {
    return null;
  }
  const abs = (path: string) => getAbsoluteSiteUrl(path);

  switch (activeTab) {
    case 'neet-hub':
      return {
        title: `NEET 2027 preparation hub: past papers, mock tests | ${SITE_NAME}`,
        description:
          'Everything for NEET in one place: attend NEET past papers from 2012 to 2026 as timed online tests, take mock tests, read NEET articles and check the exam pattern and marking.',
        keywords: `${HOME_KEYWORDS}, NEET, NEET preparation, NEET past papers, NEET mock test, NEET exam pattern`,
        canonical: abs(pathForMarketingTab('neet-hub')),
        ogImageAlt: 'KiwiTeach NEET hub with past papers and mock tests',
      };
    case 'neet':
      if (neetPyqYear) {
        return {
          title: `NEET ${neetPyqYear} PYQ online test | ${SITE_NAME}`,
          description: `Attend the NEET ${neetPyqYear} previous year question paper online with MCQ practice and answer review on KiwiTeach.`,
          keywords: `${HOME_KEYWORDS}, NEET ${neetPyqYear} PYQ, NEET ${neetPyqYear} question paper, NEET previous year paper, NEET online test`,
          canonical: abs(pathForNeetPyqYear(neetPyqYear)),
          ogImageAlt: `KiwiTeach NEET ${neetPyqYear} previous-year question practice`,
        };
      }
      return {
        title: `NEET PYQ 2012-2026 practice | ${SITE_NAME}`,
        description: NEET_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, NEET PYQ, previous year questions, medical entrance, botany, zoology, biology, chemistry, physics`,
        canonical: abs(pathForMarketingTab('neet')),
        ogImageAlt: 'KiwiTeach NEET previous-year questions practice for teachers in India',
      };
    case 'iiser-hub':
      return {
        title: `IAT exam 2027: what the IISER Aptitude Test is, pattern, syllabus, past papers | ${SITE_NAME}`,
        description:
          'What the IISER Aptitude Test (IAT) is, which seven IISERs and other institutes admit through it, IAT 2027 date (6 June 2027), the official pattern and syllabus, and IAT past papers 2017–2025 as free tests.',
        keywords: `${HOME_KEYWORDS}, IAT, IAT exam, IISER exam, IISER Aptitude Test, what is IAT exam, IISER full form, IAT full form, IAT 2027`,
        canonical: abs(pathForMarketingTab('iiser-hub')),
        ogImageAlt: 'KiwiTeach IISER hub with IAT past papers',
      };
    case 'iiser':
      if (neetPyqYear) {
        return {
          title: `IAT ${neetPyqYear} question paper with answers and solutions (free test + PDF) | ${SITE_NAME}`,
          description: `The IISER Aptitude Test (IAT) ${neetPyqYear} question paper: all 60 questions in Biology, Chemistry, Mathematics and Physics with answers and explanations. Attend it as a 3-hour timed test or download the PDF.`,
          keywords: `${HOME_KEYWORDS}, IAT ${neetPyqYear} question paper, IISER ${neetPyqYear} question paper, IAT ${neetPyqYear} paper, IISER IAT ${neetPyqYear} solutions, IAT ${neetPyqYear} answer key`,
          canonical: abs(pathForIiserPyqYear(neetPyqYear)),
          ogImageAlt: `KiwiTeach IISER IAT ${neetPyqYear} past paper practice`,
        };
      }
      return {
        title: `IISER IAT previous year question papers 2017–2025 with solutions (PDF + free test) | ${SITE_NAME}`,
        description:
          'IISER Aptitude Test (IAT) previous year question papers 2017–2025: 8 full papers, 480 questions with answers and explanations in Biology, Chemistry, Mathematics and Physics. Free timed tests, PDF download, real IISER sample papers.',
        keywords: `${HOME_KEYWORDS}, IISER previous year question paper, IAT question paper, IISER sample paper, IISER question paper, IAT PYQ PDF, IISER question papers with solution PDF`,
        canonical: abs(pathForMarketingTab('iiser')),
        ogImageAlt: 'KiwiTeach IISER IAT previous year papers',
      };
    case 'test-prep':
      return {
        title: `NEET test prep & mock papers for teachers | ${SITE_NAME}`,
        description: TEST_PREP_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, NEET test prep, coaching centre, exam software`,
        canonical: abs(pathForMarketingTab('test-prep')),
        ogImageAlt: 'NEET test prep and mock papers for coaching centres — KiwiTeach',
      };
    case 'mock-tests':
      return {
        title: mockTestId
          ? `${mockDbSlug?.toUpperCase() ?? 'Mock'} · ${mockTestId.replace(/-/g, ' ')} | ${SITE_NAME}`
          : mockDbSlug
            ? `${mockDbSlug.toUpperCase()} mock tests free online | ${SITE_NAME}`
            : `Free NEET mock tests online: full 180-question papers | ${SITE_NAME}`,
        description: MOCK_TESTS_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, free mock test India, online entrance exam practice, KiwiTeach mock tests`,
        canonical: abs(pathForMockTests(mockDbSlug, mockTestId)),
        ogImageAlt: 'KiwiTeach free online mock tests for students in India',
      };
    case 'features':
      return {
        title: `Features & capabilities | ${SITE_NAME}`,
        description: FEATURES_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, features, online exam software, NEET mock tests, OMR, question bank, student mobile app`,
        canonical: abs(pathForMarketingTab('features')),
        ogImageAlt: 'KiwiTeach platform features for teachers, students, and institutes',
      };
    case 'pricing':
      return {
        title: `Pricing & plans | ${SITE_NAME}`,
        description: PRICING_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, pricing, B2B education SaaS, institute software`,
        canonical: abs(pathForMarketingTab('pricing')),
        ogImageAlt: 'KiwiTeach pricing for teachers and institutes',
      };
    case 'blog':
      return {
        title: `Journal & teaching ideas | ${SITE_NAME}`,
        description: BLOG_INDEX_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, teacher blog, assessment design, AI quizzes, FAQ, classroom technology`,
        canonical: abs(pathForMarketingTab('blog')),
        ogImageAlt: 'KiwiTeach journal — teaching and assessment ideas',
      };
    case 'privacy':
      return {
        title: `Privacy policy | ${SITE_NAME}`,
        description: PRIVACY_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, privacy policy, data protection, schools India`,
        canonical: abs(pathForMarketingTab('privacy')),
        ogImageAlt: 'KiwiTeach privacy policy',
      };
    case 'terms':
      return {
        title: `Terms of service | ${SITE_NAME}`,
        description: TERMS_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, terms of service, user agreement`,
        canonical: abs(pathForMarketingTab('terms')),
        ogImageAlt: 'KiwiTeach terms of service',
      };
    case 'about':
      return {
        title: `About Us | ${SITE_NAME}`,
        description: ABOUT_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, about KiwiTeach, education company, AI for teachers`,
        canonical: abs(pathForMarketingTab('about')),
        ogImageAlt: 'About KiwiTeach',
      };
    case 'contact':
      return {
        title: `Contact Us | ${SITE_NAME}`,
        description: CONTACT_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, contact KiwiTeach, school onboarding, product support`,
        canonical: abs(pathForMarketingTab('contact')),
        ogImageAlt: 'Contact KiwiTeach',
      };
    case 'team':
      return {
        title: `Authors and Team | ${SITE_NAME}`,
        description: TEAM_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, KiwiTeach team, education authors, teacher resources`,
        canonical: abs(pathForMarketingTab('team')),
        ogImageAlt: 'KiwiTeach authors and team',
      };
    case 'editorial':
      return {
        title: `Editorial Guidelines | ${SITE_NAME}`,
        description: EDITORIAL_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, editorial guidelines, education content, AI writing policy`,
        canonical: abs(pathForMarketingTab('editorial')),
        ogImageAlt: 'KiwiTeach editorial guidelines',
      };
    case 'html-sitemap':
      return {
        title: `HTML Sitemap | ${SITE_NAME}`,
        description: HTML_SITEMAP_DESCRIPTION,
        keywords: `${HOME_KEYWORDS}, HTML sitemap, KiwiTeach pages, site links`,
        canonical: abs(pathForMarketingTab('html-sitemap')),
        ogImageAlt: 'KiwiTeach HTML sitemap',
      };
    case 'tools':
      // Free tools set their own title, description, canonical and schema (features/tools/ToolsApp).
      return null;
    case 'kiwiscan':
    case 'kiwitable': {
      const product = activeTab === 'kiwiscan' ? KIWISCAN_SEO : KIWITABLE_SEO;
      return {
        title: `${product.title} | ${SITE_NAME}`,
        description: product.description,
        keywords: product.keywords,
        canonical: abs(pathForMarketingTab(activeTab)),
        ogImageAlt: product.ogImageAlt,
      };
    }
    default:
      return {
        title: `${SITE_NAME} | ${SITE_TAGLINE}`,
        description: HOME_DESCRIPTION,
        keywords: HOME_KEYWORDS,
        canonical: abs(pathForMarketingTab('home')),
        ogImageAlt: 'KiwiTeach — AI tools for teachers, lesson plans, and NEET exam prep',
      };
  }
}

export type LandingSeoPack = NonNullable<ReturnType<typeof buildLandingSeoPack>>;
