import { APP_PATH } from '@kiwiteach/shared';
import { useCallback, useSyncExternalStore } from 'react';
import { isSectionId, type SectionId } from './sections';

/** The section a path like /app/paper-tests/... points at, or null for /app itself or an unknown one. */
export function sectionFromPath(pathname: string): SectionId | null {
  if (pathname !== APP_PATH && !pathname.startsWith(`${APP_PATH}/`)) return null;
  const slug = pathname.slice(APP_PATH.length).split('/').find(Boolean);
  return slug && isSectionId(slug) ? slug : null;
}

export function pathForSection(id: SectionId): string {
  return `${APP_PATH}/${id}`;
}

const NAVIGATED = 'kiwi:navigate';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAVIGATED, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAVIGATED, onChange);
  };
}

/** The current path, and a way to move within the app without a page load. */
export function usePath(): [string, (path: string, options?: { replace?: boolean }) => void] {
  const path = useSyncExternalStore(subscribe, () => window.location.pathname);
  const navigate = useCallback((to: string, { replace = false } = {}) => {
    if (to === window.location.pathname) return;
    if (replace) window.history.replaceState(null, '', to);
    else window.history.pushState(null, '', to);
    window.dispatchEvent(new Event(NAVIGATED));
  }, []);
  return [path, navigate];
}
