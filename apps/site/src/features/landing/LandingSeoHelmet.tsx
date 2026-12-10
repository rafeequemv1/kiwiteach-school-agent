import type React from 'react';
import { useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  getDefaultOgImageUrl,
  getSiteOrigin,
  PRODUCTION_SITE_ORIGIN,
  SITE_NAME,
} from '../../seo/siteConfig';
import { buildLandingJsonLd } from './landingSeoJsonLd';
import { buildLandingSeoPack } from './landingSeoPack';
import type { LandingMarketingTab } from './marketingRoutes';
import { LANDING_HOME_HERO_IMAGE, NEET_TEST_PREP_HERO_SLIDES } from './theme';

export type LandingSeoTab = LandingMarketingTab;

interface LandingSeoHelmetProps {
  activeTab: LandingSeoTab;
  neetPyqYear?: number | null;
  mockDbSlug?: string | null;
  mockTestId?: string | null;
}

export const LandingSeoHelmet: React.FC<LandingSeoHelmetProps> = ({
  activeTab,
  neetPyqYear = null,
  mockDbSlug = null,
  mockTestId = null,
}) => {
  const origin = getSiteOrigin() || PRODUCTION_SITE_ORIGIN;
  const ogImage = getDefaultOgImageUrl();

  const pack = useMemo(
    () => buildLandingSeoPack(activeTab, neetPyqYear, mockDbSlug, mockTestId),
    [activeTab, neetPyqYear, mockDbSlug, mockTestId, origin],
  );

  const jsonLd = useMemo(
    () => buildLandingJsonLd(activeTab, pack, origin, neetPyqYear, mockDbSlug),
    [activeTab, neetPyqYear, mockDbSlug, mockTestId, origin, pack],
  );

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
