import { MCP_CONNECT_PAGE, WELCOME_PATH } from '@kiwiteach/shared';
import { LeaveWelcome, Onboarding } from './features/auth/onboarding';
import { ToSignIn } from './features/auth/to-sign-in';
import { useMe } from './features/auth/use-me';
import { TAKE_PATH } from './features/online-tests/paths';
import { ConnectAppPage } from './features/settings/connect-app-page';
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
  // Never in the way of an online test: those pages ask nothing of a known student.
  const inTest = window.location.pathname.startsWith(`${TAKE_PATH}/`);
  if (me.data.user.accountType === null || (me.data.onboarded === false && !inTest)) {
    return <Onboarding me={me.data} />;
  }
  if (window.location.pathname === WELCOME_PATH) return <LeaveWelcome />;
  if (window.location.pathname === MCP_CONNECT_PAGE) return <ConnectAppPage />;
  return <AppShell me={me.data} />;
}
