import type React from 'react';
import { useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  getAbsoluteSiteUrl,
  getDefaultOgImageUrl,
  getSiteOrigin,
  HOME_DESCRIPTION,
  HOME_KEYWORDS,
  PRODUCTION_SITE_ORIGIN,
  SITE_NAME,
  SITE_TAGLINE,
} from '../../seo/siteConfig';
import {
  type LandingMarketingTab,
  pathForMarketingTab,
  pathForMockTests,
  pathForNeetPyqYear,
} from './marketingRoutes';
import { KIWISCAN_SEO, KIWITABLE_SEO, type ProductSeoPack } from './products/productContent';
import {
  LANDING_CONTACT_EMAIL,
  LANDING_HOME_HERO_IMAGE,
  NEET_TEST_PREP_HERO_SLIDES,
} from './theme';

/** Product pages: SEO pack + the category label used as the middle breadcrumb (`/omr-scanner/…`, `/school-timetable/…`). */
const PRODUCT_SEO: Partial<
  Record<LandingMarketingTab, { pack: ProductSeoPack; parent: { name: string } }>
> = {
  kiwiscan: { pack: KIWISCAN_SEO, parent: { name: 'OMR scanner' } },
  kiwitable: { pack: KIWITABLE_SEO, parent: { name: 'School timetable' } },
};

export type LandingSeoTab = LandingMarketingTab;

interface LandingSeoHelmetProps {
  activeTab: LandingSeoTab;
  neetPyqYear?: number | null;
  mockDbSlug?: string | null;
  mockTestId?: string | null;
}

const NEET_DESCRIPTION =
  'NEET previous year question practice for 2011-2026: choose a PYQ year and attend the paper online with KiwiTeach.';

const TEST_PREP_DESCRIPTION =
  'For teachers who run test series: pick chapters, balance difficulty, generate papers fast, and run secure online exams or print-ready sets for your NEET batch.';

const PRICING_DESCRIPTION =
  'Simple KiwiTeach plans for teachers and teams: test generation, online exams, and question workflows. Pay only for what your classroom needs.';

const BLOG_INDEX_DESCRIPTION =
  'KiwiTeach journal: ideas for assessment design, classroom rhythm, AI-assisted quiz workflows, and GEO-friendly teaching notes for educators.';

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
  'Take free NEET and IISER mock tests online on KiwiTeach. Preview three questions as a guest, sign up to finish the paper, use +4/−1 marking, and save your report. Paid mocks coming soon for aspirants across India.';

const HTML_SITEMAP_DESCRIPTION =
  'Browse the public KiwiTeach HTML sitemap for product, NEET PYQ, company, policy, and editorial pages.';

export const LandingSeoHelmet: React.FC<LandingSeoHelmetProps> = ({
  activeTab,
  neetPyqYear = null,
  mockDbSlug = null,
  mockTestId = null,
}) => {
  const origin = getSiteOrigin() || PRODUCTION_SITE_ORIGIN;
  const ogImage = getDefaultOgImageUrl();

  const pack = useMemo(() => {
    if (activeTab === 'blog-post') {
      return null;
    }
    const abs = (path: string) => getAbsoluteSiteUrl(path);

    switch (activeTab) {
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
          title: `NEET PYQ 2011-2026 practice | ${SITE_NAME}`,
          description: NEET_DESCRIPTION,
          keywords: `${HOME_KEYWORDS}, NEET PYQ, previous year questions, medical entrance, botany, zoology, biology, chemistry, physics`,
          canonical: abs(pathForMarketingTab('neet')),
          ogImageAlt: 'KiwiTeach NEET previous-year questions practice for teachers in India',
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
              : `Free NEET & IISER mock tests online | ${SITE_NAME}`,
          description: MOCK_TESTS_DESCRIPTION,
          keywords: `${HOME_KEYWORDS}, NEET mock test free online, IISER mock test, free mock test India, online entrance exam practice, KiwiTeach mock tests, IAT mock test`,
          canonical: abs(pathForMockTests(mockDbSlug, mockTestId)),
          ogImageAlt: 'KiwiTeach free NEET and IISER mock tests for students in India',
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
  }, [activeTab, neetPyqYear, mockDbSlug, mockTestId, origin]);

  const jsonLd = useMemo(() => {
    if (activeTab === 'blog-post') return null;
    if (!pack) return null;
    const navigationItems = [
      { name: 'Home', url: getAbsoluteSiteUrl(pathForMarketingTab('home')) },
      { name: 'Features', url: getAbsoluteSiteUrl(pathForMarketingTab('features')) },
      { name: 'NEET Test Prep', url: getAbsoluteSiteUrl(pathForMarketingTab('test-prep')) },
      { name: 'NEET PYQ', url: getAbsoluteSiteUrl(pathForMarketingTab('neet')) },
      { name: 'Mock test', url: getAbsoluteSiteUrl(pathForMarketingTab('mock-tests')) },
      { name: 'Pricing', url: getAbsoluteSiteUrl(pathForMarketingTab('pricing')) },
      { name: 'Blog', url: getAbsoluteSiteUrl(pathForMarketingTab('blog')) },
      { name: 'KiwiScan OMR scanner', url: getAbsoluteSiteUrl(pathForMarketingTab('kiwiscan')) },
      {
        name: 'KiwiTable school timetable',
        url: getAbsoluteSiteUrl(pathForMarketingTab('kiwitable')),
      },
      { name: 'About Us', url: getAbsoluteSiteUrl(pathForMarketingTab('about')) },
      { name: 'Contact Us', url: getAbsoluteSiteUrl(pathForMarketingTab('contact')) },
      { name: 'Privacy Policy', url: getAbsoluteSiteUrl(pathForMarketingTab('privacy')) },
      { name: 'Terms of Service', url: getAbsoluteSiteUrl(pathForMarketingTab('terms')) },
    ];

    const graph: Record<string, unknown>[] = [
      {
        '@type': ['Organization', 'EducationalOrganization'],
        '@id': `${origin}/#organization`,
        name: SITE_NAME,
        url: origin,
        logo: `${origin}/favicon.svg`,
        description: HOME_DESCRIPTION,
        areaServed: { '@type': 'Country', name: 'India' },
        email: LANDING_CONTACT_EMAIL,
        telephone: '+91-75599-81999',
        knowsAbout: [
          'AI lesson planning',
          'online exam software',
          'NEET test preparation',
          'question bank management',
          'OMR assessment',
          'teacher productivity',
        ],
        sameAs: [
          'https://x.com/kiwiteach',
          'https://www.linkedin.com/company/kiwiteach',
          'https://www.instagram.com/kiwiteach',
          'https://github.com/kiwiteach',
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: LANDING_CONTACT_EMAIL,
          telephone: '+91-75599-81999',
          areaServed: 'IN',
          availableLanguage: ['en', 'en-IN'],
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: origin,
        name: SITE_NAME,
        description: SITE_TAGLINE,
        inLanguage: 'en',
        publisher: { '@id': `${origin}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/blog?search={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'ItemList',
        '@id': `${origin}/#site-navigation`,
        name: 'KiwiTeach site navigation',
        itemListElement: navigationItems.map((item, index) => ({
          '@type': 'SiteNavigationElement',
          position: index + 1,
          name: item.name,
          url: item.url,
        })),
      },
      {
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        url: origin,
        description: HOME_DESCRIPTION,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock',
        },
      },
      {
        '@type': 'WebPage',
        '@id': `${pack.canonical}#webpage`,
        url: pack.canonical,
        name: pack.title,
        description: pack.description,
        inLanguage: 'en-IN',
        isPartOf: { '@id': `${origin}/#website` },
      },
    ];

    if (activeTab === 'home') {
      graph.push({
        '@type': 'FAQPage',
        '@id': `${pack.canonical}#faq`,
        mainEntity: [
          {
            '@type': 'Question',
            name: 'What is KiwiTeach?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'KiwiTeach is an AI teaching platform for lesson planning, assessments, NEET practice tests, and student feedback workflows.',
            },
          },
          {
            '@type': 'Question',
            name: 'Who is KiwiTeach for?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'KiwiTeach is built for teachers, schools, and coaching centres that want faster preparation and better exam-practice workflows.',
            },
          },
        ],
      });
    }

    if (activeTab === 'neet') {
      const pageName = neetPyqYear ? `NEET ${neetPyqYear} PYQ` : 'NEET PYQ';
      graph.push(
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'NEET PYQ',
              item: getAbsoluteSiteUrl(pathForMarketingTab('neet')),
            },
            ...(neetPyqYear
              ? [
                  {
                    '@type': 'ListItem',
                    position: 3,
                    name: pageName,
                    item: getAbsoluteSiteUrl(pathForNeetPyqYear(neetPyqYear)),
                  },
                ]
              : []),
          ],
        },
        {
          '@type': 'LearningResource',
          '@id': `${pack.canonical}#learning-resource`,
          name: pageName,
          description: pack.description,
          url: pack.canonical,
          learningResourceType: 'Practice test',
          educationalLevel: 'Medical entrance exam',
          teaches: neetPyqYear
            ? `NEET ${neetPyqYear} previous year questions`
            : 'NEET previous year questions',
          provider: { '@id': `${origin}/#organization` },
        },
        {
          '@type': 'FAQPage',
          '@id': `${pack.canonical}#faq`,
          mainEntity: [
            {
              '@type': 'Question',
              name: neetPyqYear
                ? `How can I attend the NEET ${neetPyqYear} PYQ test?`
                : 'How can I attend a NEET PYQ test?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: neetPyqYear
                  ? `Open the NEET ${neetPyqYear} PYQ page, sign in, and choose Attend ${neetPyqYear} test.`
                  : 'Open the NEET PYQ page, choose a year from 2011 to 2026, sign in, and start the test.',
              },
            },
            {
              '@type': 'Question',
              name: 'Which NEET PYQ years are available?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'KiwiTeach provides year pages for NEET PYQ practice from 2011 to 2026. Uploaded papers become attendable from the protected PYQ question bank.',
              },
            },
            {
              '@type': 'Question',
              name: 'Can teachers use these PYQs for practice tests?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Yes. Teachers and students can use the year-wise NEET PYQ pages for online MCQ practice and answer review.',
              },
            },
          ],
        },
      );
    }

    if (activeTab === 'mock-tests') {
      const mockLabel = mockDbSlug ? `${mockDbSlug.toUpperCase()} mock tests` : 'Mock tests';
      graph.push(
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Mock tests',
              item: getAbsoluteSiteUrl(pathForMarketingTab('mock-tests')),
            },
            ...(mockDbSlug
              ? [
                  {
                    '@type': 'ListItem',
                    position: 3,
                    name: mockLabel,
                    item: getAbsoluteSiteUrl(pathForMockTests(mockDbSlug)),
                  },
                ]
              : []),
          ],
        },
        {
          '@type': 'LearningResource',
          '@id': `${pack.canonical}#learning-resource`,
          name: mockLabel,
          description: pack.description,
          url: pack.canonical,
          learningResourceType: 'Practice test',
          educationalLevel: 'Entrance exam preparation',
          teaches: mockDbSlug
            ? `${mockDbSlug.toUpperCase()} mock test practice`
            : 'NEET and IISER mock test practice',
          provider: { '@id': `${origin}/#organization` },
          audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
          inLanguage: 'en-IN',
        },
        {
          '@type': 'FAQPage',
          '@id': `${pack.canonical}#faq`,
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Are KiwiTeach mock tests free?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Yes. Free NEET and IISER mocks are available. Guests can preview the first three questions; signing up unlocks the full free paper and saves a score report. Paid mocks are listed for later unlock.',
              },
            },
            {
              '@type': 'Question',
              name: 'Which exams can I practise?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Open /mock-tests to choose NEET or IISER databases. More exam catalogs can be added later.',
              },
            },
            {
              '@type': 'Question',
              name: 'How does marking work?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Default marking is +4 for correct answers, −1 for wrong answers, and 0 for unattempted. Each mock stores duration and marking metadata.',
              },
            },
          ],
        },
      );
    }

    const productSeo = PRODUCT_SEO[activeTab];
    if (productSeo) {
      const { pack: product } = productSeo;
      const productName = activeTab === 'kiwiscan' ? 'KiwiScan' : 'KiwiTable';
      graph.push(
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: productSeo.parent.name,
              item: pack.canonical,
            },
            { '@type': 'ListItem', position: 3, name: productName, item: pack.canonical },
          ],
        },
        {
          '@type': [
            'SoftwareApplication',
            activeTab === 'kiwiscan' ? 'MobileApplication' : 'WebApplication',
          ],
          '@id': `${pack.canonical}#software`,
          name: productName,
          alternateName: `${productName} by KiwiTeach`,
          url: pack.canonical,
          description: product.definition,
          applicationCategory: product.applicationCategory,
          applicationSubCategory:
            activeTab === 'kiwiscan' ? 'OMR scanner' : 'School timetable management',
          operatingSystem: product.operatingSystem,
          inLanguage: 'en-IN',
          isAccessibleForFree: true,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock',
          },
          areaServed: { '@type': 'Country', name: 'India' },
          audience: { '@type': 'EducationalAudience', educationalRole: 'teacher' },
          publisher: { '@id': `${origin}/#organization` },
          isPartOf: { '@id': `${origin}/#website` },
          featureList: product.faqs.slice(0, 6).map((f) => f.question),
        },
        {
          '@type': 'FAQPage',
          '@id': `${pack.canonical}#faq`,
          mainEntity: product.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        },
      );
    }

    return JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    });
  }, [activeTab, neetPyqYear, mockDbSlug, mockTestId, origin, pack]);

  if (!pack) return null;

  return (
    <>
      <Helmet htmlAttributes={{ lang: 'en' }}>
        <title>{pack.title}</title>
        <meta name="description" content={pack.description} />
        <meta name="keywords" content={pack.keywords} />
        <link rel="canonical" href={pack.canonical} />
        <link rel="alternate" hrefLang="en-IN" href={pack.canonical} />
        <link rel="alternate" hrefLang="x-default" href={pack.canonical} />
        <link
          rel="alternate"
          type="text/plain"
          href={`${origin}/llms.txt`}
          title="KiwiTeach llms.txt"
        />
        <meta name="application-name" content={SITE_NAME} />
        <meta name="author" content="KiwiTeach Learning" />
        <meta name="publisher" content="KiwiTeach Learning" />
        <meta name="language" content="en-IN" />
        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:title" content={pack.title} />
        <meta property="og:description" content={pack.description} />
        <meta property="og:url" content={pack.canonical} />
        <meta property="og:type" content="website" />
        <meta property="og:image" content={ogImage} />
        <meta property="og:image:alt" content={pack.ogImageAlt} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:locale" content="en_IN" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={pack.title} />
        <meta name="twitter:description" content={pack.description} />
        <meta name="twitter:image" content={ogImage} />
        <meta name="twitter:image:alt" content={pack.ogImageAlt} />
        <meta
          name="robots"
          content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"
        />
        <meta
          name="googlebot"
          content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"
        />
        {activeTab === 'home' ? (
          <link
            rel="preload"
            href={`${origin}${LANDING_HOME_HERO_IMAGE}`}
            as="image"
            type="image/webp"
          />
        ) : null}
        {activeTab === 'test-prep' ? (
          <link
            rel="preload"
            href={`${origin}${NEET_TEST_PREP_HERO_SLIDES[0]}`}
            as="image"
            type="image/webp"
          />
        ) : null}
      </Helmet>
      {jsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      ) : null}
    </>
  );
};
