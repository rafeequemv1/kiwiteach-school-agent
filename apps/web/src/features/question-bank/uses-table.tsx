import type { QuestionUse } from '@kiwiteach/shared';
import { t } from '../../i18n';

const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const HEAD = 'whitespace-nowrap px-3 py-2 text-left font-semibold';
const CELL = 'px-3 py-2 align-top';

/** Tests, online exams and printed papers that used bank questions, newest first. */
export function UsesTable({ uses, counts = true }: { uses: QuestionUse[]; counts?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12.5px] text-kiwi-text-2">
        <thead className="border-kiwi-border border-b text-[11px] text-kiwi-faint">
          <tr>
            <th className={HEAD}>{t('usage.col.test')}</th>
            <th className={HEAD}>{t('usage.col.type')}</th>
            <th className={HEAD}>{t('usage.col.exam')}</th>
            <th className={HEAD}>{t('usage.col.classes')}</th>
            <th className={HEAD}>{t('usage.col.date')}</th>
            {counts && <th className={`${HEAD} text-right`}>{t('usage.col.questions')}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-kiwi-border">
          {uses.map((u) => (
            <tr key={`${u.kind}-${u.id}`}>
              <td className={`${CELL} min-w-36 font-medium text-kiwi-text`}>
                {u.name ?? <span className="text-kiwi-muted">{t('usage.deleted')}</span>}
                {u.mine && (
                  <span className="ml-1.5 rounded-full border border-kiwi-border px-1.5 text-[10px] text-kiwi-muted">
                    {t('usage.you')}
                  </span>
                )}
              </td>
              <td className={`${CELL} whitespace-nowrap`}>{t(`usage.type.${u.kind}`)}</td>
              <td className={CELL}>{u.exams.join(', ')}</td>
              <td className={CELL}>{u.classes.join(', ') || '—'}</td>
              <td className={`${CELL} whitespace-nowrap`}>{day(u.usedAt)}</td>
              {counts && <td className={`${CELL} text-right tabular-nums`}>{u.questions}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
