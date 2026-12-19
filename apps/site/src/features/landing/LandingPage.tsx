import { AnimatePresence, motion } from 'motion/react';
import type React from 'react';
import { lazy, Suspense } from 'react';
import { Badge } from '@/components/ui/badge';
import { IISER_PYQ_EXAM } from '../../pages/pyq-pages/pyqExams';
import { LandingHomePage } from './LandingHomePage';
import { renderPrivacy, renderTerms } from './LandingLegalPages';
import { LandingNavDrawer } from './LandingNavDrawer';
import { LandingSeoHelmet } from './LandingSeoHelmet';
import { LandingSiteFooter } from './LandingSiteFooter';
import { LandingSiteHeader } from './LandingSiteHeader';
import { renderTestPrep } from './LandingTestPrepPage';
import { renderTrustPage } from './LandingTrustPage';
import { containerVariants } from './landingPageShared';
import { PageFaqSection } from './PageFaqSection';
import { useLandingNavigation } from './useLandingNavigation';

const BlogIndexPage = lazy(() => import('../blog/BlogIndexPage'));

const BlogArticlePage = lazy(() => import('../blog/BlogArticlePage'));

const PricingPage = lazy(() => import('../../pages/PricingPage'));

const NeetPyqPage = lazy(() => import('../../pages/pyq-pages/NeetPyqPage'));

const NeetHubPage = lazy(() => import('../../pages/neet-hub/NeetHubPage'));

const IiserHubPage = lazy(() => import('../../pages/iiser-hub/IiserHubPage'));

const FeaturesPage = lazy(() => import('./FeaturesPage'));

const MockTestsPage = lazy(() => import('./MockTests/MockTestsPage'));

const KiwiScanPage = lazy(() => import('./products/KiwiScanPage'));
const ToolsApp = lazy(() => import('../tools/ToolsApp'));

const KiwiTablePage = lazy(() => import('./products/KiwiTablePage'));

const MarketingRouteFallback = () => (
  <div className="flex min-h-[360px] items-center justify-center text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
    Loading page...
  </div>
);

interface LandingPageProps {
  onLoginClick: () => void;
  onSignUpClick: () => void;
  isLoggedIn?: boolean;
  onDashboardClick?: () => void;
}

/** The key pages that end with a short FAQ (seo/pageFaqs.ts); product pages show their own. */
function faqPathFor(tab: string, neetPyqYear: number | null): string | null {
  if (tab === 'home') return '/';
  if (tab === 'features') return '/features';
  if (tab === 'neet-hub') return '/neet';
  if (tab === 'test-prep') return '/neet/test-prep';
  if (tab === 'neet' && !neetPyqYear) return '/neet/pyq';
  if (tab === 'iiser-hub') return '/iiser';
  if (tab === 'iiser' && !neetPyqYear) return '/iiser/pyq';
  if (tab === 'pricing') return '/pricing';
  return null;
}

const LandingPage: React.FC<LandingPageProps> = ({
  onLoginClick,
  onSignUpClick,
  isLoggedIn,
  onDashboardClick,
}) => {
  const {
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
  } = useLandingNavigation();
  const faqPath = faqPathFor(activeTab, neetPyqYear);

  const renderHome = () => (
    <LandingHomePage
      onPrimaryCta={isLoggedIn && onDashboardClick ? onDashboardClick : onSignUpClick}
    />
  );

  const renderNeet = () => (
    <motion.div
      key="neet"
      initial="hidden"
      animate="visible"
      exit={{ opacity: 0, y: -20 }}
      variants={containerVariants}
      className="w-full"
    >
      <Suspense fallback={<MarketingRouteFallback />}>
        <NeetPyqPage
          isLoggedIn={!!isLoggedIn}
          onLoginClick={onLoginClick}
          selectedYear={neetPyqYear}
          onYearSelect={(year) => pushMarketingRoute('neet', null, year)}
        />
      </Suspense>
    </motion.div>
  );

  const renderPricing = () => (
    <motion.div
      key="pricing"
      initial="hidden"
      animate="visible"
      exit={{ opacity: 0, y: -20 }}
      variants={containerVariants}
      className="w-full min-h-screen bg-muted/30"
    >
      <section className="border-b border-border bg-linear-to-b from-muted/50 to-background px-4 pb-8 pt-32 md:px-6 md:pb-10 md:pt-28">
        <div className="mx-auto max-w-5xl text-center">
          <Badge
            variant="secondary"
            className="mb-4 rounded-full text-[11px] font-semibold uppercase tracking-wider ring-1 ring-[#f2c44e]/25"
          >
            Pricing
          </Badge>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
            Plans for teachers &amp; teams
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground md:text-base">
            Pick a tier that matches how many tests you run and how your school or centre works.
            Checkout is secure via Dodo Payments.
          </p>
        </div>
      </section>
      <div className="px-4 pb-16 md:px-6">
        <Suspense fallback={<MarketingRouteFallback />}>
          <PricingPage embedded forceFallback />
        </Suspense>
      </div>
    </motion.div>
  );

  return (
    <div className="theme landing-marketing-scope min-h-screen bg-white font-sans text-foreground antialiased selection:bg-primary/15 selection:text-foreground">
      <LandingSeoHelmet
        activeTab={activeTab}
        neetPyqYear={neetPyqYear}
        mockDbSlug={mockDbSlug}
        mockTestId={mockTestId}
      />
      <LandingSiteHeader
        activeTab={activeTab}
        pushMarketingRoute={pushMarketingRoute}
        productsDropdownOpen={productsDropdownOpen}
        isProductsDropdownActive={isProductsDropdownActive}
        setProductsDropdownOpen={setProductsDropdownOpen}
        isLandingNavLinkActive={isLandingNavLinkActive}
        goToTab={goToTab}
        pagesDropdownOpen={pagesDropdownOpen}
        isPagesDropdownActive={isPagesDropdownActive}
        setPagesDropdownOpen={setPagesDropdownOpen}
        isLoggedIn={isLoggedIn}
        onLoginClick={onLoginClick}
        onSignUpClick={onSignUpClick}
        onDashboardClick={onDashboardClick}
        navDrawerOpen={navDrawerOpen}
        setNavDrawerOpen={setNavDrawerOpen}
      />

      <LandingNavDrawer
        navDrawerOpen={navDrawerOpen}
        setNavDrawerOpen={setNavDrawerOpen}
        isLandingNavLinkActive={isLandingNavLinkActive}
        goToTab={goToTab}
      />

      <main>
        <AnimatePresence mode="wait">
          {activeTab === 'home' && renderHome()}
          {activeTab === 'features' && (
            <motion.div
              key="features"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <FeaturesPage
                  onBackHome={() => pushMarketingRoute('home')}
                  onSignUpClick={onSignUpClick}
                  onLoginClick={onLoginClick}
                  onDashboardClick={onDashboardClick}
                  isLoggedIn={isLoggedIn}
                />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'neet-hub' && (
            <motion.div
              key="neet-hub"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <NeetHubPage
                  onNavigate={(tab, year, slug) => pushMarketingRoute(tab, slug ?? null, year)}
                />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'neet' && renderNeet()}
          {activeTab === 'iiser-hub' && (
            <motion.div
              key="iiser-hub"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <IiserHubPage onNavigate={(tab, year) => pushMarketingRoute(tab, null, year)} />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'iiser' && (
            <motion.div
              key="iiser"
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, y: -20 }}
              variants={containerVariants}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <NeetPyqPage
                  exam={IISER_PYQ_EXAM}
                  isLoggedIn={!!isLoggedIn}
                  onLoginClick={onLoginClick}
                  selectedYear={neetPyqYear}
                  onYearSelect={(year) => pushMarketingRoute('iiser', null, year)}
                />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'test-prep' &&
            renderTestPrep({
              isLoggedIn,
              onDashboardClick,
              onLoginClick,
              neetHeroSlideIdx,
              setNeetHeroSlideIdx,
              heroInsightIdx,
            })}
          {activeTab === 'mock-tests' && (
            <motion.div
              key={`mock-tests-${mockDbSlug ?? 'hub'}-${mockTestId ?? 'none'}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <MockTestsPage
                  dbSlug={mockDbSlug}
                  testId={mockTestId}
                  isLoggedIn={isLoggedIn}
                  onNavigate={(db, tid) => pushMarketingRoute('mock-tests', null, null, db, tid)}
                  onSignUpClick={onSignUpClick}
                  onLoginClick={onLoginClick}
                />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'pricing' && renderPricing()}
          {activeTab === 'kiwiscan' && (
            <motion.div
              key="kiwiscan"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <KiwiScanPage
                  isLoggedIn={isLoggedIn}
                  onSignUpClick={onSignUpClick}
                  onLoginClick={onLoginClick}
                  onDashboardClick={onDashboardClick}
                  onNavigate={(tab) => pushMarketingRoute(tab)}
                />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'tools' && (
            <motion.div
              key="tools"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full bg-zinc-50 pt-20 md:pt-24"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <ToolsApp />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'kiwitable' && (
            <motion.div
              key="kiwitable"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <KiwiTablePage
                  isLoggedIn={isLoggedIn}
                  onSignUpClick={onSignUpClick}
                  onLoginClick={onLoginClick}
                  onDashboardClick={onDashboardClick}
                  onNavigate={(tab) => pushMarketingRoute(tab)}
                />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'privacy' && renderPrivacy({ pushMarketingRoute })}
          {activeTab === 'terms' && renderTerms({ pushMarketingRoute })}
          {activeTab === 'about' && renderTrustPage('about', pushMarketingRoute)}
          {activeTab === 'contact' && renderTrustPage('contact', pushMarketingRoute)}
          {activeTab === 'team' && renderTrustPage('team', pushMarketingRoute)}
          {activeTab === 'editorial' && renderTrustPage('editorial', pushMarketingRoute)}
          {activeTab === 'html-sitemap' && renderTrustPage('html-sitemap', pushMarketingRoute)}
          {activeTab === 'blog' && (
            <motion.div
              key="blog"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <BlogIndexPage
                  onBack={() => {
                    pushMarketingRoute('home');
                  }}
                  onSelectPost={(slug) => {
                    pushMarketingRoute('blog-post', slug);
                  }}
                />
              </Suspense>
            </motion.div>
          )}
          {activeTab === 'blog-post' && blogSlug && (
            <motion.div
              key={`blog-post-${blogSlug}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28 }}
              className="w-full"
            >
              <Suspense fallback={<MarketingRouteFallback />}>
                <BlogArticlePage
                  slug={blogSlug}
                  onBack={() => {
                    pushMarketingRoute('blog');
                  }}
                  onSelectPost={(nextSlug) => {
                    pushMarketingRoute('blog-post', nextSlug);
                  }}
                />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>
        {faqPath ? <PageFaqSection key={faqPath} path={faqPath} /> : null}
      </main>

      <LandingSiteFooter pushMarketingRoute={pushMarketingRoute} />
    </div>
  );
};

export default LandingPage;
