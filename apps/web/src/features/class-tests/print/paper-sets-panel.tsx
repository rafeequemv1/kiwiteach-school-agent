import type { PaperVariant } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { LIGHT_BUTTON } from '../../../workspace';
import { failureText } from '../../review/errors';
import { PanelGroup, SelectControl, ToggleControl } from './panel-controls';
import { useClearVariants, useMakeVariants } from './use-paper';

export const ALL_SETS = 'all';

/** Paper sets A to D: make them, pick the one to print (or all), or go back to one paper. */
export function PaperSetsPanel({
  schoolId,
  testId,
  variants,
  chosen,
  onChoose,
}: {
  schoolId: string;
  testId: string;
  variants: PaperVariant[];
  chosen: string;
  onChoose: (setCode: string) => void;
}) {
  const [count, setCount] = useState<'2' | '3' | '4'>('4');
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const make = useMakeVariants(schoolId, testId);
  const clear = useClearVariants(schoolId, testId);
  const error = make.error ?? clear.error;
  const busy = make.isPending || clear.isPending;

  return (
    <PanelGroup title={t('paper.sets')}>
      {variants.length > 0 ? (
        <>
          <SelectControl
            label={t('paper.printSet')}
            value={chosen}
            options={[
              ...variants.map((v) => ({
                value: v.setCode,
                label: t('paper.setLabel', { code: v.setCode }),
              })),
              { value: ALL_SETS, label: t('paper.allSets') },
            ]}
            onChange={onChoose}
          />
          <p className="text-[11px] text-kiwi-muted">
            {t(
              variants.some((v) => v.shuffleOptions) ? 'paper.setsMadeOptions' : 'paper.setsMade',
              {
                count: variants.length,
              },
            )}
          </p>
        </>
      ) : (
        <p className="text-[11px] text-kiwi-muted">{t('paper.setsHint')}</p>
      )}
      <SelectControl
        label={t('paper.setCount')}
        value={count}
        options={(['2', '3', '4'] as const).map((n) => ({ value: n, label: n }))}
        onChange={setCount}
      />
      <ToggleControl
        label={t('paper.shuffleOptions')}
        checked={shuffleOptions}
        onChange={setShuffleOptions}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={busy}
          onClick={() =>
            make.mutate({ sets: Number(count), shuffleOptions }, { onSuccess: () => onChoose('A') })
          }
        >
          {t(variants.length > 0 ? 'paper.remakeSets' : 'paper.makeSets')}
        </button>
        {variants.length > 0 && (
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={busy}
            onClick={() => clear.mutate(undefined, { onSuccess: () => onChoose('A') })}
          >
            {t('paper.clearSets')}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(error)}
        </p>
      )}
    </PanelGroup>
  );
}
