import './src/index.css';
import React, { lazy, Suspense, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import SignInPage from './src/auth/SignInPage';
import { useSiteOneTap } from './src/auth/useSiteOneTap';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import LandingPage from './src/features/landing/LandingPage';
import { parseAuthPath } from './src/features/landing/marketingRoutes';

const AttendPage = lazy(() => import('./src/pages/attend/AttendPage'));
const IatTestPage = lazy(() => import('./src/pages/iat-tests/IatTestPage'));

/** The signed-in app lives at /app; sign-in is on this site at /login and /signup. */
const APP_PATH = '/app';
const authMode = parseAuthPath(window.location.pathname);
/** The IAT mock test screen: a page of its own, without the site's header and footer. */
const isIatTest = /^\/iiser\/mock-test\/start\/?$/.test(window.location.pathname);

/** The dashboard's test screen, also a page of its own. */
const isAttend = /^\/attend\/?$/.test(window.location.pathname);

/**
 * Static SEO pages ship a tiny inline stylesheet for the no-JS view. Once React
 * mounts, those element selectors would leak into the real page, so drop them.
 */
for (const style of document.querySelectorAll('head > style[data-seo-fallback]')) style.remove();

/** Whether someone is signed in; null until /api/me answers. */
function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/me', { headers: { accept: 'application/json' } })
      .then((res) => live && setSignedIn(res.ok))
      .catch(() => undefined); // Unknown: no One Tap either.
    return () => {
      live = false;
    };
  }, []);
  return signedIn;
}

const openApp = () => window.location.assign(APP_PATH);
/** Sign in (or sign up), then come back to this page. */
const toSignIn = (path: '/login' | '/signup') => () =>
  window.location.assign(
    `${path}?return=${encodeURIComponent(window.location.pathname + window.location.search)}`,
  );
const signIn = toSignIn('/login');
const signUp = toSignIn('/signup');

const Site: React.FC = () => {
  if (authMode) return <SignInPage initialMode={authMode === 'signup' ? 'signup' : 'login'} />;
  if (isAttend) {
    return (
      <Suspense fallback={null}>
        <AttendPage />
      </Suspense>
    );
  }
  if (isIatTest) {
    return (
      <Suspense fallback={null}>
        <IatTestPage />
      </Suspense>
    );
  }
  return <Landing />;
};

const Landing: React.FC = () => {
  const signedIn = useSignedIn();
  useSiteOneTap(signedIn);
  return (
    <LandingPage
      onLoginClick={signIn}
      onSignUpClick={signUp}
      isLoggedIn={signedIn === true}
      onDashboardClick={openApp}
    />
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
