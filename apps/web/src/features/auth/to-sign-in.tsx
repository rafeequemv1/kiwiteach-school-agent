import { SIGN_IN_PATH } from '@kiwiteach/shared';
import { useEffect } from 'react';
import { t } from '../../i18n';
import { CenteredMessage } from '../../ui';

/**
 * Signed out: the sign-in page lives on the public site (the same page the
 * old app had), and brings the person back here afterwards.
 */
export function ToSignIn() {
  useEffect(() => {
    const here = window.location.pathname + window.location.search;
    window.location.replace(`${SIGN_IN_PATH}?return=${encodeURIComponent(here)}`);
  }, []);
  return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
}
