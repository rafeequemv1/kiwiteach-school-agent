import type React from 'react';
import MockTestAttempt from './MockTestAttempt';
import MockTestsHub from './MockTestsHub';
import MockTestsList from './MockTestsList';

type Props = {
  dbSlug: string | null;
  testId: string | null;
  isLoggedIn?: boolean;
  onNavigate: (dbSlug: string | null, testId: string | null) => void;
  onSignUpClick: () => void;
  onLoginClick: () => void;
};

/** Public B2C mock-test funnel: hub → database list → attempt. */
export const MockTestsPage: React.FC<Props> = ({
  dbSlug,
  testId,
  isLoggedIn,
  onNavigate,
  onSignUpClick,
  onLoginClick,
}) => {
  if (dbSlug && testId) {
    return (
      <MockTestAttempt
        dbSlug={dbSlug}
        testId={testId}
        isLoggedIn={Boolean(isLoggedIn)}
        onBack={() => onNavigate(dbSlug, null)}
        onSignUpClick={onSignUpClick}
        onLoginClick={onLoginClick}
      />
    );
  }

  if (dbSlug) {
    return (
      <MockTestsList
        dbSlug={dbSlug}
        onBack={() => onNavigate(null, null)}
        onSelectTest={(id) => onNavigate(dbSlug, id)}
      />
    );
  }

  return (
    <MockTestsHub
      onSelectDatabase={(slug) => onNavigate(slug, null)}
      isLoggedIn={Boolean(isLoggedIn)}
      onLoginClick={onLoginClick}
    />
  );
};

export default MockTestsPage;
