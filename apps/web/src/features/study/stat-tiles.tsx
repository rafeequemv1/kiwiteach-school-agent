import type { StudyAttempt } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { statsOf } from './study-model';
import { CARD } from './study-page';

/** Four numbers about the tests they have finished; nothing before the first one. */
export function StatTiles({ attempts }: { attempts: readonly StudyAttempt[] }) {
  const s = statsOf(attempts);
  if (!s) return null;
  const percent = (n: number | null) =>
    n === null ? t('study.none') : t('study.percent', { percent: n });
  const tiles = [
    { label: t('study.stat.tests'), value: String(s.tests) },
    { label: t('study.stat.average'), value: percent(s.average) },
    { label: t('study.stat.best'), value: percent(s.best) },
    {
      label: t('study.stat.accuracy'),
      value: percent(s.accuracy),
      hint: t('study.stat.accuracyHint'),
    },
  ];
  return (
    <dl className={`${CARD} grid grid-cols-2 sm:grid-cols-4`}>
      {tiles.map((tile) => (
        <div key={tile.label} className="grid content-start gap-0.5 p-4">
          <dt className="text-kiwi-muted text-xs">{tile.label}</dt>
          <dd className="font-semibold text-2xl tracking-tight">{tile.value}</dd>
          {tile.hint && <dd className="text-[11px] text-kiwi-muted">{tile.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
