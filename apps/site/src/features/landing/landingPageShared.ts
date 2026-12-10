import type { LandingMarketingTab } from './marketingRoutes';

/** Fade-in variants shared by the marketing page sections. */
export const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

/** Navigates the marketing site without a full page load (see `useLandingNavigation`). */
export type PushMarketingRoute = (
  tab: LandingMarketingTab,
  slug?: string | null,
  pyqYear?: number | null,
  nextMockDbSlug?: string | null,
  nextMockTestId?: string | null,
) => void;
