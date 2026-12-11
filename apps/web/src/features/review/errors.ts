import { ApiCallError } from '@kiwiteach/shared';
import { errorMessage, t } from '../../i18n';

/** A message for a failed review call. */
export function failureText(error: unknown): string | null {
  if (!error) return null;
  return error instanceof ApiCallError
    ? (errorMessage(error.code) ?? t('error.generic'))
    : t('error.generic');
}
