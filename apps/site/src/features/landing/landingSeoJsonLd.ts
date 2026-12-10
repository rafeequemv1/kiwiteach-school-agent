import {
  getAbsoluteSiteUrl,
  HOME_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
} from '../../seo/siteConfig';
import { type LandingSeoPack, PRODUCT_SEO } from './landingSeoPack';
import {
  type LandingMarketingTab,
  pathForMarketingTab,
  pathForMockTests,
  pathForNeetPyqYear,
} from './marketingRoutes';
import { LANDING_CONTACT_EMAIL } from './theme';

/** schema.org JSON-LD graph (organisation, site, breadcrumbs, page entities) for a marketing tab. */
export function buildLandingJsonLd(
  activeTab: LandingMarketingTab,
  pack: LandingSeoPack | null,
  origin: string,
  neetPyqYear: number | null,
  mockDbSlug: string | null,
) {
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
}
