import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Layout,
  Menu,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type React from 'react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { KiwiTeachLogoMark } from './KiwiTeachLogoMark';
import { LandingCtaButton, LandingKeywordLine } from './LandingCtaButton';
import { LandingFooterSocial } from './LandingFooterSocial';
import { LandingHomePage } from './LandingHomePage';
import { LandingHowItWorksSection } from './LandingHowItWorksSection';
import { LandingSeoHelmet } from './LandingSeoHelmet';
import {
  HERO_FLOATING_INSIGHTS,
  LANDING_PRODUCT_NAV_ITEMS,
  NEET_PYQ_YEAR_LINKS,
  PUBLIC_BLOG_LINKS,
  TRUST_PAGE_CONTENT,
} from './landingContent';
import {
  footerLinkToMarketing,
  initialMarketingFromWindow,
  landingNavIdToHref,
} from './landingRoutes';
import {
  isNeetPyqYear,
  isRecognizedMarketingPath,
  type LandingMarketingTab,
  parseAuthPath,
  parseMarketingPath,
  pathForMarketingTab,
  pathForMockTests,
  pathForNeetPyqYear,
} from './marketingRoutes';
import {
  footerColumns,
  homePills,
  LANDING_CONTACT_EMAIL,
  LANDING_FOOTER_BLURB,
  LANDING_HERO_OUTCOME,
  LANDING_ICP_LINE,
  landingNavLinks,
  landingTheme,
  NEET_PREP_HERO_ALTS,
  NEET_TEST_PREP_HERO_SLIDES,
} from './theme';

const BlogIndexPage = lazy(() => import('../blog/BlogIndexPage'));

const BlogArticlePage = lazy(() => import('../blog/BlogArticlePage'));

const PricingPage = lazy(() => import('../../pages/PricingPage'));

const NeetPyqPage = lazy(() => import('../../pages/pyq-pages/NeetPyqPage'));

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

const LandingPage: React.FC<LandingPageProps> = ({
  onLoginClick,
  onSignUpClick,
  isLoggedIn,
  onDashboardClick,
}) => {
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
      const nextPyqYear = tab === 'neet' && isNeetPyqYear(pyqYear) ? pyqYear : null;
      const dbSlug = tab === 'mock-tests' ? nextMockDbSlug : null;
      const testId = tab === 'mock-tests' ? nextMockTestId : null;
      setBlogSlug(nextSlug);
      setNeetPyqYear(nextPyqYear);
      setMockDbSlug(dbSlug);
      setMockTestId(testId);
      setActiveTab(tab);
      let path = pathForMarketingTab(tab, nextSlug);
      if (nextPyqYear) path = pathForNeetPyqYear(nextPyqYear);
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
    else if (tabId === 'neet') pushMarketingRoute('neet');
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
    (linkId === 'mock-tests' && activeTab === 'mock-tests') ||
    (linkId === 'pricing' && activeTab === 'pricing') ||
    (linkId === 'blog' && (activeTab === 'blog' || activeTab === 'blog-post')) ||
    (linkId === 'kiwiscan' && activeTab === 'kiwiscan') ||
    (linkId === 'kiwitable' && activeTab === 'kiwitable') ||
    (linkId === 'tools' && activeTab === 'tools');

  const isPagesDropdownActive = activeTab === 'test-prep' || activeTab === 'neet';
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

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        duration: 0.5,
      },
    },
  };

  const renderPrivacy = () => (
    <motion.div
      key="privacy"
      initial="hidden"
      animate="visible"
      exit={{ opacity: 0, y: -20 }}
      variants={containerVariants}
      className="w-full"
    >
      <section className="border-b border-border bg-background px-4 pb-20 pt-28 md:px-6 md:pt-24">
        <div className="mx-auto max-w-3xl space-y-10">
          <a
            href={pathForMarketingTab('home')}
            onClick={(e) => {
              e.preventDefault();
              pushMarketingRoute('home');
            }}
            className="inline-flex text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to home
          </a>
          <header>
            <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              Privacy policy
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Last updated: April 2026. This summary explains how KiwiTeach Learning
              (&ldquo;we&rdquo;, &ldquo;us&rdquo;) handles information when you use our websites and
              teaching tools. It is not legal advice; have qualified counsel review before you rely
              on it in contracts or compliance filings.
            </p>
          </header>

          <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Who we are</h2>
              <p className="mt-3">
                KiwiTeach provides software for educators and institutions—test creation, online
                exams, lesson workflows, and related features. Our services are used by teachers,
                students, and administrators in schools and coaching centres, including in India.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Information we collect
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-foreground">Account data:</strong> name, email, role, and
                  institute or class associations you provide when you sign up or are invited.
                </li>
                <li>
                  <strong className="text-foreground">Content you create:</strong> tests, questions,
                  assignments, files you upload, and messages or metadata needed to run the product.
                </li>
                <li>
                  <strong className="text-foreground">Usage and technical data:</strong>{' '}
                  device/browser type, approximate location from IP, log data, cookies or similar
                  technologies used for security, preferences, and product improvement.
                </li>
              </ul>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                How we use information
              </h2>
              <p className="mt-3">
                We use data to provide and secure the service, authenticate users, personalise your
                workspace, analyse reliability and performance, communicate about your account,
                comply with law, and improve features. We do not sell your personal information.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Sharing</h2>
              <p className="mt-3">
                We share data with subprocessors that host infrastructure, email, analytics, or
                payments—only as needed to operate KiwiTeach and under appropriate agreements. We
                may disclose information if required by law or to protect rights and safety.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Retention &amp; security
              </h2>
              <p className="mt-3">
                We keep information for as long as your account is active and as needed for backups,
                disputes, and legal obligations. We use industry-standard safeguards, but no method
                of transmission over the Internet is perfectly secure.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Your choices</h2>
              <p className="mt-3">
                You may access, correct, or delete certain account information in the product or by
                contacting us. You can opt out of non-essential communications. Where applicable law
                grants additional rights (including in India), we will honour requests in line with
                those rules.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Children</h2>
              <p className="mt-3">
                Our services may be used in educational settings. Schools and institutions are
                responsible for obtaining any required consent for student use. If you believe we
                have collected a child&apos;s data improperly, contact us so we can address it.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Contact</h2>
              <p className="mt-3">
                Questions about this policy: use the contact options listed on the KiwiTeach website
                or your administrator&apos;s support channel.
              </p>
            </section>
            <p className="rounded-lg border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
              <strong className="text-foreground">Note:</strong> Replace contact details, entity
              name, and jurisdiction with counsel-approved wording before publication.
            </p>
          </div>
        </div>
      </section>
    </motion.div>
  );

  const renderTerms = () => (
    <motion.div
      key="terms"
      initial="hidden"
      animate="visible"
      exit={{ opacity: 0, y: -20 }}
      variants={containerVariants}
      className="w-full"
    >
      <section className="border-b border-border bg-background px-4 pb-20 pt-28 md:px-6 md:pt-24">
        <div className="mx-auto max-w-3xl space-y-10">
          <a
            href={pathForMarketingTab('home')}
            onClick={(e) => {
              e.preventDefault();
              pushMarketingRoute('home');
            }}
            className="inline-flex text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to home
          </a>
          <header>
            <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              Terms of service
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Last updated: April 2026. These terms govern use of KiwiTeach websites and software.
              They are a practical outline for early users—have qualified counsel adapt them for
              your entity, products, and regions before you treat them as binding legal text.
            </p>
          </header>

          <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Agreement</h2>
              <p className="mt-3">
                By accessing or using KiwiTeach, you agree to these terms. If you use the service on
                behalf of an organisation, you confirm you have authority to bind that organisation.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">The service</h2>
              <p className="mt-3">
                We provide online tools for teaching and assessment. Features may change; we may
                add, modify, or retire functionality with reasonable notice where practical. We aim
                for high availability but do not guarantee uninterrupted access.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Accounts &amp; eligibility
              </h2>
              <p className="mt-3">
                You must provide accurate registration information and keep credentials secure. You
                are responsible for activity under your account. We may suspend or terminate
                accounts that violate these terms or pose risk to the platform or other users.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Acceptable use</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                <li>
                  No unlawful, harmful, or deceptive activity; no attempt to disrupt, scrape, or
                  overload systems.
                </li>
                <li>No uploading malware or content you do not have rights to use.</li>
                <li>
                  Respect intellectual property and privacy of students, staff, and third parties.
                </li>
              </ul>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Content &amp; intellectual property
              </h2>
              <p className="mt-3">
                You retain rights to content you create. You grant us a limited licence to host,
                process, and display that content to operate the service. KiwiTeach name, branding,
                and software are protected; do not copy or reverse engineer except as allowed by
                law.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Subscriptions &amp; fees
              </h2>
              <p className="mt-3">
                Paid plans, taxes, and billing cycles are described at checkout or in your order.
                Failure to pay may result in restricted access. Refunds follow the policy shown at
                purchase unless law requires otherwise.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Disclaimers</h2>
              <p className="mt-3">
                The service is provided &ldquo;as is&rdquo; to the extent permitted by law. We
                disclaim implied warranties where allowed. Educational outcomes depend on many
                factors beyond software; we are not responsible for exam results or institutional
                decisions.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Limitation of liability
              </h2>
              <p className="mt-3">
                To the maximum extent permitted by law, our total liability for claims arising from
                these terms or the service is limited to the greater of amounts you paid us in the
                twelve months before the claim or a modest fixed sum. We are not liable for indirect
                or consequential damages.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Termination</h2>
              <p className="mt-3">
                You may stop using KiwiTeach at any time. We may suspend or end access for breach,
                risk, or business reasons with notice where reasonable. Provisions that should
                survive (e.g. liability limits) continue after termination.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Changes</h2>
              <p className="mt-3">
                We may update these terms. We will post the new date and, for material changes,
                provide notice through the product or email. Continued use after changes means you
                accept the updated terms.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Governing law &amp; disputes
              </h2>
              <p className="mt-3">
                Specify your chosen courts and law with counsel—for example, courts in India or
                another jurisdiction where your company is organised. Until then, this section is
                intentionally generic.
              </p>
            </section>
            <section>
              <h2 className="font-heading text-lg font-semibold text-foreground">Contact</h2>
              <p className="mt-3">
                For legal or contractual notices, use the official contact published on
                kiwiteach.com.
              </p>
            </section>
            <p className="rounded-lg border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
              <strong className="text-foreground">Note:</strong> Insert governing law, dispute
              resolution, company legal name, and registered address after legal review.
            </p>
          </div>
        </div>
      </section>
    </motion.div>
  );

  const renderTrustPage = (
    tab: Extract<LandingMarketingTab, 'about' | 'contact' | 'team' | 'editorial' | 'html-sitemap'>,
  ) => {
    const page = TRUST_PAGE_CONTENT[tab];
    const sitemapLinks: Array<{ label: string; tab: LandingMarketingTab; href: string }> = [
      { label: 'Home', tab: 'home', href: pathForMarketingTab('home') },
      { label: 'Features', tab: 'features', href: pathForMarketingTab('features') },
      { label: 'NEET Test Prep', tab: 'test-prep', href: pathForMarketingTab('test-prep') },
      { label: 'NEET PYQ', tab: 'neet', href: pathForMarketingTab('neet') },
      { label: 'Mock test', tab: 'mock-tests', href: pathForMarketingTab('mock-tests') },
      { label: 'Pricing', tab: 'pricing', href: pathForMarketingTab('pricing') },
      { label: 'Blog', tab: 'blog', href: pathForMarketingTab('blog') },
      { label: 'KiwiScan OMR scanner app', tab: 'kiwiscan', href: pathForMarketingTab('kiwiscan') },
      {
        label: 'KiwiTable school timetable',
        tab: 'kiwitable',
        href: pathForMarketingTab('kiwitable'),
      },
      { label: 'Free teacher tools', tab: 'tools', href: pathForMarketingTab('tools') },
      { label: 'About Us', tab: 'about', href: pathForMarketingTab('about') },
      { label: 'Contact Us', tab: 'contact', href: pathForMarketingTab('contact') },
      { label: 'Authors and Team', tab: 'team', href: pathForMarketingTab('team') },
      { label: 'Editorial Guidelines', tab: 'editorial', href: pathForMarketingTab('editorial') },
      { label: 'Privacy Policy', tab: 'privacy', href: pathForMarketingTab('privacy') },
      { label: 'Terms of Service', tab: 'terms', href: pathForMarketingTab('terms') },
    ];

    return (
      <motion.article
        key={tab}
        initial="hidden"
        animate="visible"
        exit={{ opacity: 0, y: -20 }}
        variants={containerVariants}
        className="w-full"
      >
        <header className="border-b border-border bg-background px-4 pb-12 pt-32 md:px-6 md:pt-28">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {page.label}
            </p>
            <h1 className="mt-3 font-heading text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
              {page.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
              {page.description}
            </p>
          </div>
        </header>
        <section className="bg-white px-4 py-12 md:px-6 md:py-16">
          <div className="mx-auto max-w-3xl space-y-8 text-sm leading-relaxed text-muted-foreground md:text-base">
            {page.sections.map((section) => (
              <section key={section.title}>
                <h2 className="font-heading text-xl font-semibold text-foreground">
                  {section.title}
                </h2>
                <p className="mt-3">
                  {tab === 'contact' && section.title === 'Email' ? (
                    <>
                      Write to{' '}
                      <a
                        className="font-semibold text-foreground"
                        href={`mailto:${LANDING_CONTACT_EMAIL}`}
                      >
                        {LANDING_CONTACT_EMAIL}
                      </a>{' '}
                      for product support, school onboarding, partnerships, or billing questions.
                    </>
                  ) : tab === 'contact' && section.title === 'Phone' ? (
                    <>
                      Call{' '}
                      <a className="font-semibold text-foreground" href="tel:+917559981999">
                        +91 75599 81999
                      </a>{' '}
                      for business and institute enquiries during India business hours.
                    </>
                  ) : (
                    section.body
                  )}
                </p>
              </section>
            ))}

            {tab === 'html-sitemap' ? (
              <>
                <section>
                  <h2 className="font-heading text-xl font-semibold text-foreground">
                    Public page links
                  </h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {sitemapLinks.map((link) => (
                      <li key={link.label}>
                        <a
                          href={link.href}
                          onClick={(e) => {
                            e.preventDefault();
                            pushMarketingRoute(link.tab);
                          }}
                          className="font-semibold text-foreground underline-offset-4 hover:underline"
                        >
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
                <section>
                  <h2 className="font-heading text-xl font-semibold text-foreground">
                    NEET PYQ year links
                  </h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {NEET_PYQ_YEAR_LINKS.map((year) => (
                      <li key={year}>
                        <a
                          href={pathForNeetPyqYear(year)}
                          onClick={(e) => {
                            e.preventDefault();
                            pushMarketingRoute('neet', null, year);
                          }}
                          className="font-semibold text-foreground underline-offset-4 hover:underline"
                        >
                          NEET {year} PYQ
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
                <section>
                  <h2 className="font-heading text-xl font-semibold text-foreground">
                    Journal article links
                  </h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {PUBLIC_BLOG_LINKS.map((post) => (
                      <li key={post.slug}>
                        <a
                          href={pathForMarketingTab('blog-post', post.slug)}
                          onClick={(e) => {
                            e.preventDefault();
                            pushMarketingRoute('blog-post', post.slug);
                          }}
                          className="font-semibold text-foreground underline-offset-4 hover:underline"
                        >
                          {post.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            ) : null}
          </div>
        </section>
      </motion.article>
    );
  };

  const renderHome = () => (
    <LandingHomePage
      onPrimaryCta={isLoggedIn && onDashboardClick ? onDashboardClick : onSignUpClick}
    />
  );

  const renderTestPrep = () => (
    <motion.div
      key="test-prep"
      initial="hidden"
      animate="visible"
      exit={{ opacity: 0, y: -20 }}
      variants={containerVariants}
      className="w-full"
    >
      <section
        id="test-prep-hero"
        className="relative border-b border-border bg-linear-to-br from-muted/80 via-background to-amber-50/30 px-4 pb-16 pt-32 md:px-6 md:pb-24 md:pt-28"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.9]"
          style={{ background: landingTheme.gradients.testPrepHeroWash }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{ background: landingTheme.gradients.glow }}
        />
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <Star
            className="absolute right-[10%] top-[18%] size-3 fill-[#f2c44e]/22 text-[#f2c44e]/38"
            strokeWidth={1}
          />
          <Star
            className="absolute bottom-[40%] left-[4%] size-3.5 fill-[#f2c44e]/18 text-[#f2c44e]/32"
            strokeWidth={1}
          />
        </div>
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2">
          <div className="space-y-7">
            <Badge
              variant="outline"
              className="h-auto max-w-full flex-wrap gap-1.5 rounded-full border-border/80 bg-background/90 px-3 py-2 text-[10px] font-semibold uppercase leading-snug tracking-wider text-muted-foreground shadow-xs sm:text-[11px]"
            >
              <Sparkles className="size-3.5 shrink-0 text-emerald-600/90" aria-hidden />
              <span>NEET prep · schools &amp; coaching centres</span>
            </Badge>
            <h1 className="font-heading text-4xl font-semibold leading-[1.08] tracking-tight text-foreground md:text-5xl lg:text-6xl">
              Create question papers for NEET prep in minutes.
              <br />
              <span className="mt-1 block text-lg font-normal leading-snug tracking-tight text-muted-foreground sm:text-xl md:text-2xl lg:max-w-xl lg:text-[1.35rem]">
                Pick chapters and topics from what you taught. Choose how many Easy, Medium, and
                Hard questions you want. Then get{' '}
                <LandingKeywordLine>NEET-style MCQs</LandingKeywordLine> for{' '}
                <span className="font-medium text-foreground/90">online class mocks</span> or{' '}
                <span className="font-medium text-foreground/90">print-ready paper tests</span>.
              </span>
            </h1>
            <p className="max-w-xl text-sm font-medium text-foreground/80">{LANDING_ICP_LINE}</p>
            <div className="flex flex-wrap gap-2">
              {homePills.map((pill) => (
                <Badge
                  key={pill}
                  variant="secondary"
                  className="h-auto gap-2 rounded-full border border-border/60 bg-background px-3 py-2 text-sm font-medium text-foreground"
                >
                  {pill}
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden />
                </Badge>
              ))}
            </div>
            <LandingCtaButton onClick={isLoggedIn ? onDashboardClick : onLoginClick}>
              Build tests free
              <ArrowRight className="size-4" aria-hidden />
            </LandingCtaButton>
          </div>

          <div className="relative">
            <Card className="overflow-hidden border border-border/80 bg-card p-3 shadow-md">
              <CardContent className="p-0">
                <div
                  className="relative min-h-[280px] overflow-hidden rounded-xl md:min-h-[420px]"
                  role="region"
                  aria-roledescription="carousel"
                  aria-label="NEET prep in practice"
                >
                  <AnimatePresence initial={false} mode="wait">
                    <motion.img
                      key={neetHeroSlideIdx}
                      src={NEET_TEST_PREP_HERO_SLIDES[neetHeroSlideIdx]}
                      alt={NEET_PREP_HERO_ALTS[neetHeroSlideIdx]}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 h-full w-full rounded-xl object-cover"
                      width={1280}
                      height={960}
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      decoding="async"
                      fetchPriority="high"
                      loading="eager"
                    />
                  </AnimatePresence>
                </div>
                <div className="mt-3 flex justify-center gap-2">
                  {NEET_TEST_PREP_HERO_SLIDES.map((_, i) => (
                    <button
                      key={NEET_TEST_PREP_HERO_SLIDES[i]}
                      type="button"
                      aria-label={`Hero image ${i + 1} of ${NEET_TEST_PREP_HERO_SLIDES.length}`}
                      aria-current={i === neetHeroSlideIdx ? 'true' : undefined}
                      onClick={() => setNeetHeroSlideIdx(i)}
                      className="h-2 w-2 rounded-full transition-opacity focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      style={{
                        backgroundColor:
                          i === neetHeroSlideIdx ? landingTheme.colors.navy : 'rgba(28,36,66,0.22)',
                        opacity: i === neetHeroSlideIdx ? 1 : 0.55,
                      }}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
            <div className="mt-3 max-w-full sm:max-w-md">
              <div className="rounded-lg border border-border bg-card px-3 py-2.5 shadow-xs">
                <AnimatePresence mode="wait">
                  {(() => {
                    const item = HERO_FLOATING_INSIGHTS[heroInsightIdx];
                    const Hi = item.Icon;
                    return (
                      <motion.div
                        key={item.title}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                        className="flex items-start gap-2.5"
                      >
                        <div className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-foreground ring-1 ring-[#f2c44e]/35">
                          <Hi className="size-4" strokeWidth={2} aria-hidden />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold leading-snug text-foreground">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                            {item.subtitle}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })()}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </section>

      <LandingHowItWorksSection />

      <section className="border-b border-zinc-200 bg-white px-4 py-16 md:px-6 md:py-24">
        <Card
          className="mx-auto max-w-5xl overflow-hidden border-0 text-white shadow-lg"
          style={{ backgroundColor: landingTheme.colors.navy }}
        >
          <CardContent className="px-6 py-12 text-center md:px-10 md:py-16">
            <h3 className="font-heading text-3xl font-semibold leading-tight md:text-5xl lg:text-6xl">
              Same-day tests.
              <br />
              <span className="text-white/90">Sane prep weeks.</span>
            </h3>
            <p className="mx-auto mb-9 mt-5 max-w-3xl text-lg text-white/90 md:text-xl">
              When the hall is booked and the batch is waiting, you shouldn&apos;t still be fixing
              margins and hunting MCQs. Your goal stays simple:{' '}
              <span className="font-medium text-white">{LANDING_HERO_OUTCOME.toLowerCase()}.</span>{' '}
              Start free, run your next practice paper from KiwiTeach, and skip the Sunday-night
              scramble.
            </p>
            <LandingCtaButton
              variant="white"
              onClick={isLoggedIn ? onDashboardClick : onLoginClick}
            >
              Start building tests
              <ArrowRight className="size-4" aria-hidden />
            </LandingCtaButton>
            <p className="mt-5 text-sm text-white/75">
              No credit card to try. Free tier available.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="border-b border-border bg-background px-4 py-20 md:px-6 md:py-32">
        <div className="mx-auto max-w-7xl">
          <div className="mb-16 text-center">
            <h2 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              Meet the founders
            </h2>
          </div>

          <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2 md:gap-8">
            <Card className="border-border/80 text-center shadow-xs">
              <CardContent className="space-y-6 p-8 md:p-10">
                <div className="mx-auto h-32 w-32 overflow-hidden rounded-full border border-border bg-muted">
                  <img
                    src="https://picsum.photos/seed/rafeeque/200/200"
                    alt="Rafeeque Mavoor, CEO and co-founder of KiwiTeach"
                    className="h-full w-full object-cover"
                    width={200}
                    height={200}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div>
                  <h4 className="font-heading text-xl font-semibold text-foreground">
                    Rafeeque Mavoor
                  </h4>
                  <p className="mt-1 text-sm font-medium text-primary">CEO &amp; Co-founder</p>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  IISER Thiruvananthapuram alumni. Building KiwiTeach so teachers spend less time
                  inventing questions and more time moving students forward.
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/80 text-center shadow-xs">
              <CardContent className="space-y-6 p-8 md:p-10">
                <div className="mx-auto h-32 w-32 overflow-hidden rounded-full border border-border bg-muted">
                  <img
                    src="https://picsum.photos/seed/favaz/200/200"
                    alt="Favaz Ahammed, CTO and co-founder of KiwiTeach"
                    className="h-full w-full object-cover"
                    width={200}
                    height={200}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div>
                  <h4 className="font-heading text-xl font-semibold text-foreground">
                    Favaz Ahammed
                  </h4>
                  <p className="mt-1 text-sm font-medium text-primary">CTO &amp; Co-founder</p>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  IISER Pune alumni. Focused on reliable AI workflows so faculty can trust what
                  ships to the classroom.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </motion.div>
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
      <header className="fixed top-0 z-50 w-full border-b border-zinc-200/90 bg-white shadow-[0_1px_0_0_rgba(0,0,0,0.03)]">
        <nav
          aria-label="Primary navigation"
          className="relative mx-auto flex min-h-15 w-full max-w-7xl items-center justify-between gap-3 px-3 py-2 sm:px-4 md:px-6"
        >
          <a
            href={pathForMarketingTab('home')}
            aria-current={activeTab === 'home' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              pushMarketingRoute('home');
            }}
            className="relative z-1 flex min-w-0 shrink-0 cursor-pointer items-center gap-2 sm:gap-3 no-underline"
          >
            <KiwiTeachLogoMark decorative className="h-9 w-9 sm:h-10 sm:w-10" />
            <span className="truncate text-lg font-semibold tracking-tight text-zinc-900 sm:text-xl">
              KiwiTeach
            </span>
          </a>

          <div className="pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 lg:flex">
            <div className="pointer-events-auto flex items-center gap-4 whitespace-nowrap xl:gap-6">
              {landingNavLinks.map((link) => {
                if (link.id === 'neet') return null;
                if (link.id === 'products') {
                  return (
                    <div key="products-dropdown" className="relative">
                      <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={productsDropdownOpen}
                        aria-current={isProductsDropdownActive ? 'page' : undefined}
                        onClick={() => setProductsDropdownOpen((open) => !open)}
                        onBlur={(e) => {
                          if (
                            !e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null)
                          ) {
                            setProductsDropdownOpen(false);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 border-b-2 px-0.5 py-1 text-[15px] font-semibold transition-colors ${
                          isProductsDropdownActive
                            ? 'border-black text-black'
                            : 'border-transparent text-black hover:text-black'
                        }`}
                      >
                        Products
                        <ChevronDown
                          className={`size-3.5 transition-transform ${productsDropdownOpen ? 'rotate-180' : ''}`}
                          aria-hidden
                        />
                      </button>
                      {productsDropdownOpen ? (
                        <div
                          role="menu"
                          className="absolute left-1/2 top-full mt-3 w-64 -translate-x-1/2 rounded-xl border border-zinc-100 bg-white p-1 shadow-xl shadow-zinc-900/10"
                          onMouseDown={(e) => e.preventDefault()}
                        >
                          {LANDING_PRODUCT_NAV_ITEMS.map((item) => {
                            const active = isLandingNavLinkActive(item.id);
                            return (
                              <a
                                key={item.id}
                                role="menuitem"
                                href={landingNavIdToHref(item.id)}
                                aria-current={active ? 'page' : undefined}
                                onClick={(e) => {
                                  e.preventDefault();
                                  goToTab(item.id);
                                }}
                                className={`block rounded-lg px-3 py-2.5 no-underline transition-colors ${
                                  active ? 'bg-zinc-100' : 'hover:bg-zinc-50'
                                }`}
                              >
                                <span className="block text-[15px] font-semibold text-black">
                                  {item.label}
                                </span>
                                <span className="block text-xs font-medium text-zinc-500">
                                  {item.hint}
                                </span>
                              </a>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                }
                if (link.id === 'test-prep') {
                  return (
                    <div key="pages-dropdown" className="relative">
                      <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={pagesDropdownOpen}
                        aria-current={isPagesDropdownActive ? 'page' : undefined}
                        onClick={() => setPagesDropdownOpen((open) => !open)}
                        onBlur={(e) => {
                          if (
                            !e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null)
                          ) {
                            setPagesDropdownOpen(false);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 border-b-2 px-0.5 py-1 text-[15px] font-semibold transition-colors ${
                          isPagesDropdownActive
                            ? 'border-black text-black'
                            : 'border-transparent text-black hover:text-black'
                        }`}
                      >
                        NEET
                        <ChevronDown
                          className={`size-3.5 transition-transform ${pagesDropdownOpen ? 'rotate-180' : ''}`}
                          aria-hidden
                        />
                      </button>
                      {pagesDropdownOpen ? (
                        <div
                          role="menu"
                          className="absolute left-1/2 top-full mt-3 w-48 -translate-x-1/2 rounded-xl border border-zinc-100 bg-white p-1 shadow-xl shadow-zinc-900/10"
                          onMouseDown={(e) => e.preventDefault()}
                        >
                          {[
                            { id: 'test-prep', label: 'NEET Test Prep' },
                            { id: 'neet', label: 'NEET PYQ' },
                          ].map((item) => {
                            const active = isLandingNavLinkActive(item.id);
                            return (
                              <a
                                key={item.id}
                                role="menuitem"
                                href={landingNavIdToHref(item.id)}
                                aria-current={active ? 'page' : undefined}
                                onClick={(e) => {
                                  e.preventDefault();
                                  goToTab(item.id);
                                }}
                                className={`block rounded-lg px-3 py-2.5 text-[15px] font-semibold no-underline transition-colors ${
                                  active ? 'bg-zinc-100 text-black' : 'text-black hover:bg-zinc-50'
                                }`}
                              >
                                {item.label}
                              </a>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                }
                const active = isLandingNavLinkActive(link.id);
                return (
                  <a
                    key={link.id}
                    href={landingNavIdToHref(link.id)}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      goToTab(link.id);
                    }}
                    className={`border-b-2 px-0.5 py-1 text-[15px] font-semibold transition-colors no-underline ${
                      active
                        ? 'border-black text-black'
                        : 'border-transparent text-black hover:text-black'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
            </div>
          </div>

          <div className="relative z-1 flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!isLoggedIn ? (
              <>
                <button
                  type="button"
                  onClick={onLoginClick}
                  className="shrink-0 whitespace-nowrap rounded-full border border-zinc-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:border-[#f2c44e]/50 hover:bg-amber-50/40 sm:px-3.5 sm:text-[15px]"
                >
                  Sign in
                </button>
                <LandingCtaButton
                  onClick={onSignUpClick}
                  className="h-10! px-5! text-xs! sm:h-11! sm:px-6! sm:text-sm!"
                >
                  Get started
                </LandingCtaButton>
              </>
            ) : (
              <LandingCtaButton
                onClick={() => onDashboardClick?.()}
                className="h-9! gap-1 px-3! text-xs! sm:h-10! sm:gap-1.5 sm:px-4! sm:text-sm!"
              >
                <Layout className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden />
                Dashboard
              </LandingCtaButton>
            )}
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-900 shadow-xs transition-colors hover:bg-zinc-50 lg:hidden sm:h-11 sm:w-11"
              aria-expanded={navDrawerOpen}
              aria-controls="landing-nav-drawer"
              aria-label={navDrawerOpen ? 'Close menu' : 'Open page menu'}
              onClick={() => setNavDrawerOpen((o) => !o)}
            >
              {navDrawerOpen ? (
                <X className="h-5 w-5" strokeWidth={2.25} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={2.25} />
              )}
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {navDrawerOpen && (
          <>
            <motion.button
              key="landing-nav-backdrop"
              type="button"
              aria-label="Close menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-60 bg-zinc-900/35"
              onClick={() => setNavDrawerOpen(false)}
            />
            <motion.aside
              key="landing-nav-panel"
              id="landing-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Site pages"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="fixed right-0 top-0 z-61 flex h-full w-[min(22rem,calc(100vw-1rem))] max-w-md flex-col border-l border-zinc-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Menu</p>
                <button
                  type="button"
                  onClick={() => setNavDrawerOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-50"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" strokeWidth={2} />
                </button>
              </div>
              <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-4 pb-10">
                {landingNavLinks.map((link) => {
                  if (link.id === 'products') {
                    return (
                      <div key="products-group" className="my-1 border-y border-zinc-100 py-2">
                        <p className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          Products
                        </p>
                        {LANDING_PRODUCT_NAV_ITEMS.map((item) => {
                          const active = isLandingNavLinkActive(item.id);
                          return (
                            <a
                              key={item.id}
                              href={landingNavIdToHref(item.id)}
                              aria-current={active ? 'page' : undefined}
                              onClick={(e) => {
                                e.preventDefault();
                                goToTab(item.id);
                              }}
                              className={`block rounded-lg px-4 py-3 text-left no-underline transition-colors ${
                                active
                                  ? 'bg-primary text-primary-foreground'
                                  : 'text-zinc-900 hover:bg-zinc-100'
                              }`}
                            >
                              <span className="block text-base font-medium">{item.label}</span>
                              <span
                                className={`block text-xs ${active ? 'text-primary-foreground/80' : 'text-zinc-500'}`}
                              >
                                {item.hint}
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    );
                  }
                  const isActive = isLandingNavLinkActive(link.id);
                  return (
                    <a
                      key={link.id}
                      href={landingNavIdToHref(link.id)}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        goToTab(link.id);
                      }}
                      className={`rounded-lg px-4 py-3.5 text-left text-base font-medium transition-colors no-underline ${
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-zinc-900 hover:bg-zinc-100'
                      }`}
                    >
                      {link.label}
                    </a>
                  );
                })}
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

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
          {activeTab === 'neet' && renderNeet()}
          {activeTab === 'test-prep' && renderTestPrep()}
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
          {activeTab === 'privacy' && renderPrivacy()}
          {activeTab === 'terms' && renderTerms()}
          {activeTab === 'about' && renderTrustPage('about')}
          {activeTab === 'contact' && renderTrustPage('contact')}
          {activeTab === 'team' && renderTrustPage('team')}
          {activeTab === 'editorial' && renderTrustPage('editorial')}
          {activeTab === 'html-sitemap' && renderTrustPage('html-sitemap')}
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
      </main>

      <footer className="border-t border-border bg-background px-4 pb-10 pt-16 text-foreground sm:px-6 sm:pt-24">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-14 mb-16">
            <div className="lg:col-span-2 space-y-6">
              <div className="flex items-center gap-3">
                <KiwiTeachLogoMark decorative className="h-10 w-10" />
                <span className="text-2xl font-semibold tracking-tight">KiwiTeach</span>
              </div>
              <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
                {LANDING_FOOTER_BLURB}
              </p>
              <address className="not-italic text-sm leading-relaxed text-muted-foreground">
                <a
                  className="block transition-colors hover:text-foreground"
                  href={`mailto:${LANDING_CONTACT_EMAIL}`}
                >
                  {LANDING_CONTACT_EMAIL}
                </a>
                <a
                  className="block transition-colors hover:text-foreground"
                  href="tel:+917559981999"
                >
                  +91 75599 81999
                </a>
              </address>
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Follow us
                </p>
                <LandingFooterSocial />
              </div>
            </div>
            {footerColumns.map((column) => (
              <div key={column.title} className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {column.title}
                </p>
                <ul className="space-y-3">
                  {column.links.map((link) => {
                    const m = footerLinkToMarketing(link);
                    if (m) {
                      return (
                        <li key={link}>
                          <a
                            href={m.href}
                            onClick={(e) => {
                              e.preventDefault();
                              pushMarketingRoute(m.tab);
                            }}
                            className="text-muted-foreground transition-colors hover:text-foreground no-underline"
                          >
                            {link}
                          </a>
                        </li>
                      );
                    }
                    return (
                      <li key={link}>
                        <span className="text-muted-foreground">{link}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <div className="flex flex-col items-center justify-between gap-6 border-t border-border pt-8 md:flex-row">
            <p className="text-sm font-medium text-muted-foreground">
              © 2026 KiwiTeach Learning. All rights reserved.
            </p>
            <div className="flex flex-wrap justify-center gap-5 md:gap-8">
              {[
                'Privacy Policy',
                'Terms of Service',
                'About Us',
                'Contact Us',
                'Authors and Team',
              ].map((label) => {
                const m = footerLinkToMarketing(label === 'Authors and Team' ? 'Our Team' : label);
                if (!m) return null;
                return (
                  <a
                    key={label}
                    href={m.href}
                    onClick={(e) => {
                      e.preventDefault();
                      pushMarketingRoute(m.tab);
                    }}
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground no-underline"
                  >
                    {label}
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
