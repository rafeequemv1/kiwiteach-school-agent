import './src/index.css';
import './src/platform/theme/kiwiTheme.css';
import './src/kiwi-layout-overrides.css';
import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import LandingPage from './src/features/landing/LandingPage';
import { isAuthPath } from './src/features/landing/marketingRoutes';

/** The signed-in app lives at /app; it shows sign-in when there is no session. */
const APP_PATH = '/app';

// Old sign-in links (/login, /signup, /forgot-password) now go to the app's sign-in.
if (isAuthPath(window.location.pathname)) window.location.replace(APP_PATH);

/**
 * Static SEO pages ship a tiny inline stylesheet for the no-JS view. Once React
 * mounts, those element selectors would leak into the real page, so drop them.
 */
document.querySelectorAll<HTMLStyleElement>('head > style').forEach((style) => {
  if (style.dataset.viteDevId) return;
  const isFallback =
    style.hasAttribute('data-seo-fallback') ||
    (style.textContent?.includes('.cta { display: inline-flex;') && style.textContent.includes('max-width: 980px'));
  if (isFallback) style.remove();
});

function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let live = true;
    fetch('/api/me', { headers: { accept: 'application/json' } })
      .then((res) => live && setSignedIn(res.ok))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return signedIn;
}

const openApp = () => window.location.assign(APP_PATH);
/** Sign in, then come back to this page. */
const signIn = () =>
  window.location.assign(
    `${APP_PATH}?return=${encodeURIComponent(window.location.pathname + window.location.search)}`,
  );

const Site: React.FC = () => {
  const signedIn = useSignedIn();
  return (
    <LandingPage onLoginClick={signIn} onSignUpClick={signIn} isLoggedIn={signedIn} onDashboardClick={openApp} />
  );
};

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Could not find root element to mount to');

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <HelmetProvider>
      <ErrorBoundary variant="app" label="site">
        <Site />
      </ErrorBoundary>
    </HelmetProvider>
  </React.StrictMode>,
);
