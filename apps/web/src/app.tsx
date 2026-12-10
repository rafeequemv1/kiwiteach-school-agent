import { ChooseAccountType } from './features/auth/choose-account-type';
import { ToSignIn } from './features/auth/to-sign-in';
import { useMe } from './features/auth/use-me';
import { AppShell } from './features/shell/app-shell';
import { t } from './i18n';
import { isSignedOut } from './lib/api';
import { CenteredMessage, QuietButton } from './ui';

export function App() {
  const me = useMe();
  if (me.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (me.isError) {
    if (isSignedOut(me.error)) return <ToSignIn />;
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
  if (me.data.user.accountType === null) return <ChooseAccountType />;
  return <AppShell me={me.data} />;
}
