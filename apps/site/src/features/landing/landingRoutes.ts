/** Extracted from LandingPage.tsx (module-level helpers; no component state). */
import {
  type LandingMarketingTab,
  parseMarketingPath,
  pathForMarketingTab,
} from './marketingRoutes';

export function initialMarketingFromWindow(): {
  tab: LandingMarketingTab;
  blogSlug: string | null;
  neetPyqYear: number | null;
  mockDbSlug: string | null;
  mockTestId: string | null;
} {
  if (typeof window === 'undefined') {
    return { tab: 'home', blogSlug: null, neetPyqYear: null, mockDbSlug: null, mockTestId: null };
  }
  return parseMarketingPath(window.location.pathname);
}

export function landingNavIdToHref(id: string): string {
  switch (id) {
    case 'home':
      return pathForMarketingTab('home');
    case 'features':
      return pathForMarketingTab('features');
    case 'neet-hub':
      return pathForMarketingTab('neet-hub');
    case 'test-prep':
      return pathForMarketingTab('test-prep');
    case 'neet':
      return pathForMarketingTab('neet');
    case 'iiser-hub':
      return pathForMarketingTab('iiser-hub');
    case 'iiser':
      return pathForMarketingTab('iiser');
    case 'mock-tests':
      return pathForMarketingTab('mock-tests');
    case 'pricing':
      return pathForMarketingTab('pricing');
    case 'blog':
      return pathForMarketingTab('blog');
    case 'kiwiscan':
      return pathForMarketingTab('kiwiscan');
    case 'kiwitable':
      return pathForMarketingTab('kiwitable');
    case 'tools':
      return pathForMarketingTab('tools');
    default:
      return pathForMarketingTab('home');
  }
}

export function footerLinkToMarketing(
  link: string,
): { href: string; tab: LandingMarketingTab } | null {
  const map: Record<string, LandingMarketingTab> = {
    Home: 'home',
    Features: 'features',
    NEET: 'neet-hub',
    'NEET Test Prep': 'test-prep',
    'NEET PYQ': 'neet',
    IISER: 'iiser-hub',
    'IISER PYQ': 'iiser',
    'Mock test': 'mock-tests',
    Pricing: 'pricing',
    Blog: 'blog',
    'About Us': 'about',
    'Our Team': 'team',
    'Contact Us': 'contact',
    Contact: 'contact',
    'Editorial Guidelines': 'editorial',
    'HTML Sitemap': 'html-sitemap',
    'Privacy Policy': 'privacy',
    'Terms of Service': 'terms',
    'KiwiScan OMR scanner': 'kiwiscan',
    'KiwiTable timetable': 'kiwitable',
    'Free teacher tools': 'tools',
  };
  const tab = map[link];
  if (!tab) return null;
  return { href: pathForMarketingTab(tab), tab };
}
