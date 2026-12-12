import { ApiCallError } from '@kiwiteach/shared';
import { t } from '../../i18n';

/** Errors that mean the school's plan is the limit (billing/limits.ts in the API). */
const PLAN_LIMITS = new Set(['staff_seats_full', 'student_seats_full', 'plan_feature']);

export const BILLING_PATH = '/app/settings/billing';

/** "Upgrade plan", next to an error when the plan's seats or features stopped the change. */
export function UpgradeLink({ error }: { error: unknown }) {
  if (!(error instanceof ApiCallError) || !PLAN_LIMITS.has(error.code)) return null;
  return (
    <a
      href={BILLING_PATH}
      className="font-medium text-brand-700 text-sm underline underline-offset-2 dark:text-brand-300"
    >
      {t('billing.upgradeLink')}
    </a>
  );
}
