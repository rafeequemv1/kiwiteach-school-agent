import { FIGURE_SOURCES, type FigureSource } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { QuietButton } from '../../../ui';
import { SELECT } from '../../question-bank/chapter-picker';
import { useFigureIssues } from './use-figure-import';

/** Figures that could not be copied, newest first; bank questions open in the editor. */
export function FigureIssues({
  tick,
  onEditQuestion,
}: {
  tick: number;
  onEditQuestion: (id: string) => void;
}) {
  const [source, setSource] = useState<FigureSource | undefined>();
  const [page, setPage] = useState(1);
  const issues = useFigureIssues(source, page, tick);
  const total = issues.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / (issues.data?.pageSize ?? 50)));

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-medium text-sm">{t('figimport.broken', { count: total })}</h3>
        <select
          aria-label={t('figimport.bySource')}
          className={`${SELECT} w-auto`}
          value={source ?? ''}
          onChange={(e) => {
            setSource((e.target.value || undefined) as FigureSource | undefined);
            setPage(1);
          }}
        >
          <option value="">{t('bank.all')}</option>
          {FIGURE_SOURCES.map((s) => (
            <option key={s} value={s}>
              {t(`figimport.source.${s}`)}
            </option>
          ))}
        </select>
      </div>
      {issues.isError && (
        <p role="alert" className="text-rose-600 text-sm">
          {t('figimport.loadFailed')}
        </p>
      )}
      {issues.data?.issues.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('figimport.noBroken')}</p>
      )}
      <ul className="grid gap-1.5">
        {issues.data?.issues.map((i) => (
          <li
            key={i.id}
            className="grid gap-1 rounded-lg border border-kiwi-border p-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <div className="grid min-w-0 gap-0.5">
              <span className="truncate font-mono text-xs" title={i.url}>
                {i.url}
              </span>
              <span className="text-kiwi-muted text-xs">
                {t(`figimport.source.${i.source}`)} · {t('figimport.field', { field: i.field })} ·{' '}
                {t(`figimport.reason.${i.reason}`)}
                {i.detail ? ` (${i.detail})` : ''}
              </span>
            </div>
            {i.source === 'bank' ? (
              <QuietButton
                className="justify-self-start border border-kiwi-border"
                onClick={() => onEditQuestion(i.rowId)}
              >
                {t('figimport.edit')}
              </QuietButton>
            ) : (
              <span className="font-mono text-kiwi-muted text-xs">{i.rowId}</span>
            )}
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <QuietButton disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('own.prev')}
          </QuietButton>
          <span className="text-kiwi-muted">{t('qtable.page', { page, pages })}</span>
          <QuietButton disabled={page >= pages} onClick={() => setPage(page + 1)}>
            {t('own.next')}
          </QuietButton>
        </div>
      )}
    </div>
  );
}
