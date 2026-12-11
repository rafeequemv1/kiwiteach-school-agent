import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { Card } from './box';
import { dollars, useAiUsage } from './use-settings';

/** The school's AI spend this month against its limit, per teacher. */
export function AiUsage({ schoolId }: { schoolId: string }) {
  const usage = useAiUsage(schoolId);
  const data = usage.data;
  const share = data && data.limitMicros > 0 ? Math.min(1, data.spentMicros / data.limitMicros) : 0;
  return (
    <Card title={t('settings.aiUsage')}>
      {usage.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(usage.error)}
        </p>
      )}
      {!data ? (
        !usage.error && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
      ) : (
        <>
          <p className="font-semibold text-2xl tabular-nums tracking-tight">
            {t('settings.aiUsageOf', {
              spent: dollars(data.spentMicros),
              limit: dollars(data.limitMicros),
            })}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-kiwi-hover" aria-hidden="true">
            <div
              className={`h-full rounded-full ${share > 0.9 ? 'bg-kiwi-danger' : 'bg-brand-500'}`}
              style={{ width: `${share * 100}%` }}
            />
          </div>
          {data.reservedMicros > 0 && (
            <p className="text-kiwi-muted text-xs">
              {t('settings.aiReserved', { amount: dollars(data.reservedMicros) })}
            </p>
          )}
          {data.teachers.length === 0 ? (
            <p className="text-kiwi-muted text-sm">{t('settings.aiNone')}</p>
          ) : (
            <ul className="grid divide-y divide-kiwi-border text-sm">
              {data.teachers.map((row) => (
                <li
                  key={row.userId ?? 'gone'}
                  className="flex flex-wrap justify-between gap-2 py-2"
                >
                  <span className="min-w-0 truncate">
                    {row.displayName ??
                      t(row.userId ? 'settings.unnamed' : 'settings.formerMember')}
                  </span>
                  <span className="text-kiwi-muted tabular-nums">
                    {t('settings.aiTeacherRow', {
                      questions: row.questions,
                      cost: dollars(row.costMicros),
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-kiwi-muted text-xs">{t('settings.aiAsk')}</p>
        </>
      )}
    </Card>
  );
}
