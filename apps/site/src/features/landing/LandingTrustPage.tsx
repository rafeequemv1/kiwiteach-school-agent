import { motion } from 'motion/react';
import { FoundersSection } from './FoundersSection';
import { NEET_PYQ_YEAR_LINKS, PUBLIC_BLOG_LINKS, TRUST_PAGE_CONTENT } from './landingContent';
import { containerVariants, type PushMarketingRoute } from './landingPageShared';
import {
  IISER_PYQ_YEARS,
  type LandingMarketingTab,
  pathForIiserPyqYear,
  pathForMarketingTab,
  pathForNeetPyqYear,
} from './marketingRoutes';
import { LANDING_CONTACT_EMAIL } from './theme';

/** About, contact, team, editorial guidelines and the HTML sitemap. */
export const renderTrustPage = (
  tab: Extract<LandingMarketingTab, 'about' | 'contact' | 'team' | 'editorial' | 'html-sitemap'>,
  pushMarketingRoute: PushMarketingRoute,
) => {
  const page = TRUST_PAGE_CONTENT[tab];
  const sitemapLinks: Array<{ label: string; tab: LandingMarketingTab; href: string }> = [
    { label: 'Home', tab: 'home', href: pathForMarketingTab('home') },
    { label: 'Features', tab: 'features', href: pathForMarketingTab('features') },
    { label: 'NEET hub', tab: 'neet-hub', href: pathForMarketingTab('neet-hub') },
    { label: 'NEET Test Prep', tab: 'test-prep', href: pathForMarketingTab('test-prep') },
    { label: 'NEET PYQ', tab: 'neet', href: pathForMarketingTab('neet') },
    { label: 'IISER hub', tab: 'iiser-hub', href: pathForMarketingTab('iiser-hub') },
    { label: 'IISER PYQ', tab: 'iiser', href: pathForMarketingTab('iiser') },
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

          {tab === 'about' ? (
            <FoundersSection />
          ) : tab === 'team' ? (
            <FoundersSection heading="Our founders" />
          ) : null}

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
                  IISER PYQ year links
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {IISER_PYQ_YEARS.map((year) => (
                    <li key={year}>
                      <a
                        href={pathForIiserPyqYear(year)}
                        onClick={(e) => {
                          e.preventDefault();
                          pushMarketingRoute('iiser', null, year);
                        }}
                        className="font-semibold text-foreground underline-offset-4 hover:underline"
                      >
                        IISER IAT {year} PYQ
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
              {PUBLIC_BLOG_LINKS.length > 0 ? (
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
              ) : null}
            </>
          ) : null}
        </div>
      </section>
    </motion.article>
  );
};
