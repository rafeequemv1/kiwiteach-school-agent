import { t } from '../../../i18n';

/** "Morning, Asha" by the clock, as the old app greeted. */
export function greeting(firstName: string, hour = new Date().getHours()) {
  const name = firstName || t('agent.there');
  if (hour < 12) return t('agent.morning', { name });
  if (hour < 17) return t('agent.afternoon', { name });
  return t('agent.evening', { name });
}
