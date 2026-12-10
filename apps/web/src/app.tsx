import { SignIn } from './features/auth/sign-in';
import { useSession } from './features/auth/use-session';
import { Home } from './features/schools/home';
import { t } from './i18n';
import { CenteredMessage } from './ui';

export function App() {
  const session = useSession();
  if (session === undefined) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  return session ? <Home /> : <SignIn />;
}
