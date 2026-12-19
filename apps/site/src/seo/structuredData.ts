import { SUPPORT_EMAIL, SUPPORT_PHONE_SCHEMA } from '@kiwiteach/shared/contact';
import { FOUNDER_REFS } from '@kiwiteach/shared/founders';
import { PLANS } from '@kiwiteach/shared/plans';
import {
  KIWISCAN_FAQS,
  KIWISCAN_SEO,
  KIWITABLE_FAQS,
  KIWITABLE_SEO,
  type ProductSeoPack,
} from '../features/landing/products/productContent';

import { KIWITEACH_DEFINITION, PAGE_ANSWERS, type PageFaq } from './pageFaqs';

/**
 * The schema.org data every pre-rendered page carries (added at build time by
 * staticGraphPlugin.ts): one Organization and one WebSite for the whole site,
 * plus, on the pages that show them, the FAQ, the KiwiTeach app with its
 * plans, and the KiwiScan and KiwiTable apps. Page-specific nodes (WebPage,
 * BreadcrumbList, LearningResource) stay in each page's own HTML.
 *
 * Nothing here is invented: contact details from @kiwiteach/shared/contact,
 * prices from @kiwiteach/shared/plans, FAQs from text shown on the page.
 */
export const SITE_ORIGIN = 'https://www.kiwiteach.com';
const ORG_ID = `${SITE_ORIGIN}/#organization`;
const WEBSITE_ID = `${SITE_ORIGIN}/#website`;

/** The public profiles linked from the site's footer and structured data. */
export const SOCIAL_PROFILES = [
  'https://x.com/kiwiteach',
  'https://www.linkedin.com/company/kiwiteach',
  'https://www.instagram.com/kiwiteach',
  'https://github.com/kiwiteach',
];

type Node = Record<string, unknown>;

export function organizationNode(): Node {
  return {
    '@type': ['Organization', 'EducationalOrganization'],
    '@id': ORG_ID,
    name: 'KiwiTeach',
    legalName: 'KiwiTeach Learning',
    url: `${SITE_ORIGIN}/`,
    logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/pwa-512.png`, width: 512, height: 512 },
    description: KIWITEACH_DEFINITION,
    email: SUPPORT_EMAIL,
    telephone: SUPPORT_PHONE_SCHEMA,
    address: { '@type': 'PostalAddress', addressRegion: 'Kerala', addressCountry: 'IN' },
    areaServed: { '@type': 'Country', name: 'India' },
    sameAs: SOCIAL_PROFILES,
    founder: FOUNDER_REFS,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: SUPPORT_EMAIL,
      telephone: SUPPORT_PHONE_SCHEMA,
      areaServed: 'IN',
      availableLanguage: ['en', 'en-IN'],
    },
  };
}

export function websiteNode(): Node {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: `${SITE_ORIGIN}/`,
    name: 'KiwiTeach',
    description: 'AI lesson plans, tests and feedback for teachers, schools and coaching centres',
    inLanguage: 'en-IN',
    publisher: { '@id': ORG_ID },
  };
}

/** Rupees from paise, as schema.org prices are written ("1999"). */
const rupees = (paise: number) => String(Math.round(paise / 100));

/** The KiwiTeach web app, with one offer per plan that has a price. */
export function kiwiteachAppNode(): Node {
  const offers: Node[] = [];
  for (const plan of PLANS) {
    if (plan.pricing === 'free') {
      offers.push({ '@type': 'Offer', name: plan.title, price: '0', priceCurrency: 'INR' });
    } else if (plan.pricing === 'fixed') {
      for (const [paise, unit] of [
        [plan.monthlyPaise, 'MON'],
        [plan.yearlyPaise, 'ANN'],
      ] as const) {
        if (paise == null) continue;
        offers.push({
          '@type': 'Offer',
          name: `${plan.title} (${unit === 'MON' ? 'monthly' : 'yearly'})`,
          price: rupees(paise),
          priceCurrency: 'INR',
          priceSpecification: {
            '@type': 'UnitPriceSpecification',
            price: rupees(paise),
            priceCurrency: 'INR',
            unitCode: unit,
          },
        });
      }
    }
  }
  return {
    '@type': ['SoftwareApplication', 'WebApplication'],
    '@id': `${SITE_ORIGIN}/#software`,
    name: 'KiwiTeach',
    url: `${SITE_ORIGIN}/`,
    description: KIWITEACH_DEFINITION,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
    inLanguage: 'en-IN',
    audience: { '@type': 'EducationalAudience', educationalRole: ['teacher', 'student'] },
    offers: offers.map((offer) => ({ ...offer, url: `${SITE_ORIGIN}/pricing` })),
    publisher: { '@id': ORG_ID },
  };
}

function productAppNode(path: string, name: string, seo: ProductSeoPack, kind: string): Node {
  const url = `${SITE_ORIGIN}${path}`;
  return {
    '@type': ['SoftwareApplication', kind],
    '@id': `${url}#software`,
    name,
    alternateName: `${name} by KiwiTeach`,
    url,
    description: seo.definition,
    applicationCategory: seo.applicationCategory,
    operatingSystem: seo.operatingSystem,
    inLanguage: 'en-IN',
    areaServed: { '@type': 'Country', name: 'India' },
    audience: { '@type': 'EducationalAudience', educationalRole: 'teacher' },
    publisher: { '@id': ORG_ID },
  };
}

/** Every FAQ a page shows, by path. */
export function pageFaqs(path: string): readonly PageFaq[] {
  if (path === '/omr-scanner/kiwiscan') return KIWISCAN_FAQS;
  if (path === '/school-timetable/kiwitable') return KIWITABLE_FAQS;
  return PAGE_ANSWERS[path]?.faqs ?? [];
}

function faqNode(path: string, faqs: readonly PageFaq[]): Node {
  const url = `${SITE_ORIGIN}${path === '/' ? '/' : path}`;
  return {
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    url,
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

/** The site-wide nodes plus the ones this page earns. `path` is the page's public path. */
export function siteNodesFor(path: string): Node[] {
  const nodes = [organizationNode(), websiteNode()];
  if (path === '/' || path === '/features' || path === '/pricing') nodes.push(kiwiteachAppNode());
  if (path === '/omr-scanner/kiwiscan') {
    nodes.push(productAppNode(path, 'KiwiScan', KIWISCAN_SEO, 'MobileApplication'));
  }
  if (path === '/school-timetable/kiwitable') {
    nodes.push(productAppNode(path, 'KiwiTable', KIWITABLE_SEO, 'WebApplication'));
  }
  const faqs = pageFaqs(path);
  if (faqs.length > 0) nodes.push(faqNode(path, faqs));
  return nodes;
}
