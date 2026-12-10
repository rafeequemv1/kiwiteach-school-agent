import { SignIn } from './features/auth/sign-in';
import { useMe } from './features/auth/use-me';
import { Home } from './features/schools/home';
import { t } from './i18n';
import { isSignedOut } from './lib/api';
import { CenteredMessage, QuietButton } from './ui';

export function App() {
  const me = useMe();
  if (me.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (me.isError) {
    if (isSignedOut(me.error)) return <SignIn />;
    return (
      <CenteredMessage>
        <span role="alert" className="grid justify-items-center gap-3">
          {t('common.unavailable')}
          <QuietButton type="button" onClick={() => me.refetch()}>
            {t('common.retry')}
          </QuietButton>
        </span>
      </CenteredMessage>
    );
  }
  return <Home me={me.data} />;
}
