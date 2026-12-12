import {
  DEFAULT_PLATFORM_BRANDING,
  PUBLIC_PLATFORM_LOGO_PATH,
  type ResponseOf,
  routes,
} from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../../lib/api';

type Branding = ResponseOf<typeof routes.platformBranding>;

const DEFAULTS: Branding = { ...DEFAULT_PLATFORM_BRANDING, logoVersion: null };

export const PLATFORM_BRANDING_KEY = ['platform-branding'];

/**
 * KiwiTeach's own branding (Admin → Branding), with the built-in values
 * until it arrives or if it cannot be read.
 */
export function usePlatformBrandingQuery() {
  return useQuery({
    queryKey: PLATFORM_BRANDING_KEY,
    queryFn: ({ signal }) => api(routes.platformBranding, { signal }),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function usePlatformBranding(): Branding {
  return usePlatformBrandingQuery().data ?? DEFAULTS;
}

export const platformLogoUrl = (version: string) =>
  `${PUBLIC_PLATFORM_LOGO_PATH}?v=${encodeURIComponent(version)}`;

/** Paints the app's brand colour from the platform branding (the old app's theme). */
export function useBrandColors({ primaryColor, accentColor }: Branding) {
  useEffect(() => {
    const root = document.documentElement.style;
    if (primaryColor === DEFAULT_PLATFORM_BRANDING.primaryColor) {
      for (const v of ['500', '600', '700']) root.removeProperty(`--color-brand-${v}`);
      return;
    }
    root.setProperty('--color-brand-500', primaryColor);
    root.setProperty('--color-brand-600', accentColor);
    root.setProperty('--color-brand-700', `color-mix(in oklab, ${accentColor} 80%, black)`);
  }, [primaryColor, accentColor]);
}
