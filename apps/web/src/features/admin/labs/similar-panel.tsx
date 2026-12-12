import { EMBEDDING_SOURCES, type EmbeddingSource } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../../i18n';
import { DARK_BUTTON } from '../../../workspace';
import { SELECT } from '../../question-bank/chapter-picker';
import { failureText } from '../../review/errors';
import { Card } from '../../settings/card';
import { useSimilar } from './use-labs';

const INPUT =
  'h-8 min-w-0 flex-1 rounded-md border border-kiwi-border bg-kiwi-surface px-2 font-mono text-xs';

/** "Find similar": the questions closest to one, in its own bank or all three. */
export function SimilarPanel({
  initial,
}: {
  initial: { id: string; source: EmbeddingSource } | null;
}) {
  const [draft, setDraft] = useState(initial?.id ?? '');
  const [source, setSource] = useState<EmbeddingSource>(initial?.source ?? 'bank');
  const [where, setWhere] = useState<EmbeddingSource | 'all'>('all');
  const [asked, setAsked] = useState(initial?.id ?? '');
  const similar = useSimilar(asked, source, where);

  function submit(e: FormEvent) {
    e.preventDefault();
    setAsked(draft.trim());
  }

  return (
    <Card title={t('labs.similar.title')}>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('labs.similar.source')}
          className={`${SELECT} w-auto`}
          value={source}
          onChange={(e) => setSource(e.target.value as EmbeddingSource)}
        >
          {EMBEDDING_SOURCES.map((s) => (
            <option key={s} value={s}>
              {t(`labs.source.${s}`)}
            </option>
          ))}
        </select>
        <input
          aria-label={t('labs.similar.questionId')}
          placeholder={t('labs.similar.questionId')}
          className={INPUT}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <select
          aria-label={t('labs.similar.in')}
          className={`${SELECT} w-auto`}
          value={where}
          onChange={(e) => setWhere(e.target.value as EmbeddingSource | 'all')}
        >
          <option value="all">{t('labs.similar.inAll')}</option>
          {EMBEDDING_SOURCES.map((s) => (
            <option key={s} value={s}>
              {t(`labs.source.${s}`)}
            </option>
          ))}
        </select>
        <button type="submit" className={DARK_BUTTON} disabled={draft.trim() === ''}>
          {t('labs.similar.find')}
        </button>
      </form>
      {similar.isFetching && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}
      {similar.isError && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(similar.error)}
        </p>
      )}
      {similar.data && (
        <div className="grid gap-2 text-sm">
          <p className="rounded-md bg-kiwi-surface-muted p-2">
            {similar.data.question.questionText}
          </p>
          <p className="text-kiwi-muted text-xs">
            {t('labs.similar.scanned', { count: similar.data.scanned })}
          </p>
          <ol className="grid gap-2">
            {similar.data.matches.map((m) => (
              <li
                key={`${m.source}:${m.id}`}
                className="grid gap-1 rounded-md border border-kiwi-border p-2"
              >
                <span className="text-kiwi-muted text-xs">
                  {t('labs.similarity', { value: m.score.toFixed(3) })} ·{' '}
                  {t(`labs.source.${m.source}`)}
                  {m.chapterName ? ` · ${m.chapterName}` : ''}
                  {m.difficulty ? ` · ${m.difficulty}` : ''}
                </span>
                <span className="line-clamp-3">{m.questionText}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
}
