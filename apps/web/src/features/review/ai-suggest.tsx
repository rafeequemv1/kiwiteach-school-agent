import type { ResponseOf, routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { LIGHT_BUTTON } from '../../workspace';
import { MathText } from '../question-bank/math';
import { useSuggest } from '../question-bank/tools/use-content';
import { failureText } from './errors';

type Suggestion = ResponseOf<typeof routes.suggestForQuestion>;

/**
 * AI help in the operator's editor (Workers AI): suggests an explanation, or
 * a difficulty and topic. A suggestion only fills the form when the operator
 * uses it, and is saved only with the form.
 */
export function AiSuggest({
  questionId,
  onUse,
}: {
  questionId: string;
  onUse: (s: Suggestion) => void;
}) {
  const suggest = useSuggest();
  const [shown, setShown] = useState<Suggestion | null>(null);
  const ask = (kind: 'explanation' | 'meta') =>
    suggest.mutate({ questionId, kind }, { onSuccess: setShown });

  return (
    <div className="grid gap-2 rounded-lg border border-kiwi-border border-dashed p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium text-kiwi-muted">{t('ai.suggest.title')}</span>
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={suggest.isPending}
          onClick={() => ask('explanation')}
        >
          {t('ai.suggest.explanation')}
        </button>
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={suggest.isPending}
          onClick={() => ask('meta')}
        >
          {t('ai.suggest.meta')}
        </button>
        {suggest.isPending && <span className="text-kiwi-muted">{t('ai.suggest.working')}</span>}
      </div>
      {suggest.error && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(suggest.error)}
        </p>
      )}
      {shown && (
        <section className="grid gap-2 text-sm" aria-label={t('ai.suggest.result')}>
          {shown.explanation && <MathText text={shown.explanation} />}
          {(shown.difficulty || shown.topic) && (
            <p>
              {t('ai.suggest.metaResult', {
                difficulty: shown.difficulty ?? '—',
                topic: shown.topic ?? '—',
              })}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              className={LIGHT_BUTTON}
              onClick={() => {
                onUse(shown);
                setShown(null);
              }}
            >
              {t('ai.suggest.use')}
            </button>
            <button type="button" className={LIGHT_BUTTON} onClick={() => setShown(null)}>
              {t('ai.suggest.discard')}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
