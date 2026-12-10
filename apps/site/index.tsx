import './src/index.css';
import './src/platform/theme/kiwiTheme.css';
import './src/kiwi-layout-overrides.css';
import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import SignInPage from './src/auth/SignInPage';
import LandingPage from './src/features/landing/LandingPage';
import { parseAuthPath } from './src/features/landing/marketingRoutes';

/** The signed-in app lives at /app; sign-in is on this site at /login and /signup. */
const APP_PATH = '/app';
const authMode = parseAuthPath(window.location.pathname);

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
/** Sign in (or sign up), then come back to this page. */
const toSignIn = (path: '/login' | '/signup') => () =>
  window.location.assign(`${path}?return=${encodeURIComponent(window.location.pathname + window.location.search)}`);
const signIn = toSignIn('/login');
const signUp = toSignIn('/signup');

const Site: React.FC = () => {
  if (authMode) return <SignInPage initialMode={authMode === 'signup' ? 'signup' : 'login'} />;
  return <Landing />;
};

const Landing: React.FC = () => {
  const signedIn = useSignedIn();
  return (
    <LandingPage onLoginClick={signIn} onSignUpClick={signUp} isLoggedIn={signedIn} onDashboardClick={openApp} />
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
