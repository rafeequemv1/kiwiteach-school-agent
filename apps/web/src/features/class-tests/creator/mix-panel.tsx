import { DIFFICULTIES, STYLE_KINDS } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { Panel } from '../../../workspace';
import { BOX } from './chapter-row';
import type { Mix, PaperMix } from './mix';

const SMALL = `${BOX} w-16 text-kiwi-text`;
const pct = (v: string) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const sum = (mix: Mix<string> | null) =>
  Object.values(mix ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0);

/** The whole paper's difficulty and style mix (percent) and figure count, as the old creator. */
export function MixPanel({
  mix,
  onChange,
  total,
}: {
  mix: PaperMix;
  onChange: (mix: PaperMix) => void;
  total: number;
}) {
  const over = sum(mix.difficulty) > 100 || sum(mix.styles) > 100;
  return (
    <Panel title={t('creator.mixTitle')}>
      <div className="grid gap-3 p-3 text-xs">
        <p className="text-kiwi-muted">{t('creator.mixHint')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex w-28 items-center gap-1.5 font-medium">
            <input
              type="checkbox"
              checked={mix.difficulty !== null}
              onChange={(e) =>
                onChange({
                  ...mix,
                  difficulty: e.target.checked ? { Easy: 30, Medium: 50, Hard: 20 } : null,
                })
              }
            />
            {t('bank.difficulty')}
          </label>
          {mix.difficulty &&
            DIFFICULTIES.map((d) => (
              <label key={d} className="flex items-center gap-1">
                {d}
                <input
                  type="number"
                  min={0}
                  max={100}
                  aria-label={t('creator.percentOf', { name: d })}
                  value={mix.difficulty?.[d] ?? 0}
                  onChange={(e) =>
                    onChange({
                      ...mix,
                      difficulty: { ...mix.difficulty, [d]: pct(e.target.value) },
                    })
                  }
                  className={SMALL}
                />
                %
              </label>
            ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex w-28 items-center gap-1.5 font-medium">
            <input
              type="checkbox"
              checked={mix.styles !== null}
              onChange={(e) =>
                onChange({
                  ...mix,
                  styles: e.target.checked
                    ? { mcq: 70, assertion: 10, matching: 10, statements: 10 }
                    : null,
                })
              }
            />
            {t('creator.style')}
          </label>
          {mix.styles &&
            STYLE_KINDS.map((k) => (
              <label key={k} className="flex items-center gap-1">
                {t(`bank.kind.${k}`)}
                <input
                  type="number"
                  min={0}
                  max={100}
                  aria-label={t('creator.percentOf', { name: t(`bank.kind.${k}`) })}
                  value={mix.styles?.[k] ?? 0}
                  onChange={(e) =>
                    onChange({ ...mix, styles: { ...mix.styles, [k]: pct(e.target.value) } })
                  }
                  className={SMALL}
                />
                %
              </label>
            ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex w-28 items-center gap-1.5 font-medium">
            <input
              type="checkbox"
              checked={mix.figures !== null}
              onChange={(e) => onChange({ ...mix, figures: e.target.checked ? 0 : null })}
            />
            {t('creator.figures')}
          </label>
          {mix.figures !== null && (
            <label className="flex items-center gap-1">
              <input
                type="number"
                min={0}
                max={total}
                aria-label={t('creator.figureCount')}
                value={mix.figures}
                onChange={(e) =>
                  onChange({
                    ...mix,
                    figures: Math.max(0, Math.min(total, Math.round(Number(e.target.value) || 0))),
                  })
                }
                className={SMALL}
              />
              {t('creator.ofQuestions', { count: total })}
            </label>
          )}
        </div>
        {over && (
          <p role="alert" className="text-rose-600">
            {t('creator.over100')}
          </p>
        )}
      </div>
    </Panel>
  );
}
