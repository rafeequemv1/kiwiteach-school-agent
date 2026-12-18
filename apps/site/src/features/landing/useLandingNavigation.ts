import { useCallback, useEffect, useState } from 'react';
import { HERO_FLOATING_INSIGHTS } from './landingContent';
import { initialMarketingFromWindow } from './landingRoutes';
import {
  isIiserPyqYear,
  isNeetPyqYear,
  isRecognizedMarketingPath,
  type LandingMarketingTab,
  parseAuthPath,
  parseMarketingPath,
  pathForIiserPyqYear,
  pathForMarketingTab,
  pathForMockTests,
  pathForNeetPyqYear,
} from './marketingRoutes';
import { NEET_TEST_PREP_HERO_SLIDES } from './theme';

/**
 * Client-side routing for the marketing site (tab, blog slug, PYQ year, mock test from the URL),
 * the nav drawer and dropdowns, and the test-prep hero rotation.
 */
export function useLandingNavigation() {
  const [activeTab, setActiveTab] = useState<LandingMarketingTab>(
    () => initialMarketingFromWindow().tab,
  );
  const [blogSlug, setBlogSlug] = useState<string | null>(
    () => initialMarketingFromWindow().blogSlug,
  );
  const [neetPyqYear, setNeetPyqYear] = useState<number | null>(
    () => initialMarketingFromWindow().neetPyqYear,
  );
  const [mockDbSlug, setMockDbSlug] = useState<string | null>(
    () => initialMarketingFromWindow().mockDbSlug,
  );
  const [mockTestId, setMockTestId] = useState<string | null>(
    () => initialMarketingFromWindow().mockTestId,
  );
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [pagesDropdownOpen, setPagesDropdownOpen] = useState(false);
  const [productsDropdownOpen, setProductsDropdownOpen] = useState(false);
  const [heroInsightIdx, setHeroInsightIdx] = useState(0);
  const [neetHeroSlideIdx, setNeetHeroSlideIdx] = useState(0);

  const pushMarketingRoute = useCallback(
    (
      tab: LandingMarketingTab,
      slug: string | null = null,
      pyqYear: number | null = null,
      nextMockDbSlug: string | null = null,
      nextMockTestId: string | null = null,
    ) => {
      const nextSlug = tab === 'blog-post' ? slug : null;
      const nextPyqYear =
        (tab === 'neet' && isNeetPyqYear(pyqYear)) || (tab === 'iiser' && isIiserPyqYear(pyqYear))
          ? pyqYear
          : null;
      const dbSlug = tab === 'mock-tests' ? nextMockDbSlug : null;
      const testId = tab === 'mock-tests' ? nextMockTestId : null;
      setBlogSlug(nextSlug);
      setNeetPyqYear(nextPyqYear);
      setMockDbSlug(dbSlug);
      setMockTestId(testId);
      setActiveTab(tab);
      let path = pathForMarketingTab(tab, nextSlug);
      if (nextPyqYear) {
        path = tab === 'iiser' ? pathForIiserPyqYear(nextPyqYear) : pathForNeetPyqYear(nextPyqYear);
      }
      if (tab === 'mock-tests') path = pathForMockTests(dbSlug, testId);
      window.history.pushState(null, '', path);
      setNavDrawerOpen(false);
    },
    [],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname;
    if (parseAuthPath(path)) return;
    if (path === '/dashboard' || path.startsWith('/dashboard/')) return;
    if (!isRecognizedMarketingPath(path)) {
      window.history.replaceState(null, '', pathForMarketingTab('home'));
      setActiveTab('home');
      setBlogSlug(null);
      setNeetPyqYear(null);
      setMockDbSlug(null);
      setMockTestId(null);
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      const path = window.location.pathname;
      if (parseAuthPath(path)) return;
      if (path === '/dashboard' || path.startsWith('/dashboard/')) return;
      const {
        tab,
        blogSlug: slug,
        neetPyqYear: year,
        mockDbSlug: db,
        mockTestId: tid,
      } = parseMarketingPath(path);
      setActiveTab(tab);
      setBlogSlug(slug);
      setNeetPyqYear(year);
      setMockDbSlug(db);
      setMockTestId(tid);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (activeTab !== 'test-prep') return;
    const id = window.setInterval(() => {
      setHeroInsightIdx((i) => (i + 1) % HERO_FLOATING_INSIGHTS.length);
    }, 4800);
    return () => clearInterval(id);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'test-prep') return;
    const id = window.setInterval(() => {
      setNeetHeroSlideIdx((i) => (i + 1) % NEET_TEST_PREP_HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(id);
  }, [activeTab]);

  const goToTab = (tabId: string) => {
    if (tabId === 'features') pushMarketingRoute('features');
    else if (tabId === 'test-prep') pushMarketingRoute('test-prep');
    else if (tabId === 'blog') pushMarketingRoute('blog');
    else if (tabId === 'pricing') pushMarketingRoute('pricing');
    else if (tabId === 'neet-hub') pushMarketingRoute('neet-hub');
    else if (tabId === 'neet') pushMarketingRoute('neet');
    else if (tabId === 'iiser-hub') pushMarketingRoute('iiser-hub');
    else if (tabId === 'iiser') pushMarketingRoute('iiser');
    else if (tabId === 'mock-tests') pushMarketingRoute('mock-tests');
    else if (tabId === 'kiwiscan') pushMarketingRoute('kiwiscan');
    else if (tabId === 'kiwitable') pushMarketingRoute('kiwitable');
    else if (tabId === 'tools') pushMarketingRoute('tools');
    else pushMarketingRoute('home');
    setPagesDropdownOpen(false);
    setProductsDropdownOpen(false);
  };

  const isLandingNavLinkActive = (linkId: string) =>
    (linkId === 'home' && activeTab === 'home') ||
    (linkId === 'features' && activeTab === 'features') ||
    (linkId === 'test-prep' && activeTab === 'test-prep') ||
    (linkId === 'neet' && activeTab === 'neet') ||
    (linkId === 'neet-hub' && activeTab === 'neet-hub') ||
    (linkId === 'iiser-hub' && (activeTab === 'iiser-hub' || activeTab === 'iiser')) ||
    (linkId === 'mock-tests' && activeTab === 'mock-tests') ||
    (linkId === 'pricing' && activeTab === 'pricing') ||
    (linkId === 'blog' && (activeTab === 'blog' || activeTab === 'blog-post')) ||
    (linkId === 'kiwiscan' && activeTab === 'kiwiscan') ||
    (linkId === 'kiwitable' && activeTab === 'kiwitable') ||
    (linkId === 'tools' && activeTab === 'tools');

  const isPagesDropdownActive =
    activeTab === 'neet-hub' ||
    activeTab === 'test-prep' ||
    activeTab === 'neet' ||
    activeTab === 'iiser-hub' ||
    activeTab === 'iiser' ||
    activeTab === 'mock-tests';
  const isProductsDropdownActive = activeTab === 'kiwiscan' || activeTab === 'kiwitable';

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const closeIfDesktop = () => {
      if (mq.matches) setNavDrawerOpen(false);
    };
    mq.addEventListener('change', closeIfDesktop);
    closeIfDesktop();
    return () => mq.removeEventListener('change', closeIfDesktop);
  }, []);

  useEffect(() => {
    if (!navDrawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [navDrawerOpen]);

  useEffect(() => {
    if (!navDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navDrawerOpen]);

  return {
    activeTab,
    blogSlug,
    neetPyqYear,
    mockDbSlug,
    mockTestId,
    navDrawerOpen,
    setNavDrawerOpen,
    pagesDropdownOpen,
    setPagesDropdownOpen,
    productsDropdownOpen,
    setProductsDropdownOpen,
    heroInsightIdx,
    neetHeroSlideIdx,
    setNeetHeroSlideIdx,
    pushMarketingRoute,
    goToTab,
    isLandingNavLinkActive,
    isPagesDropdownActive,
    isProductsDropdownActive,
  };
}
