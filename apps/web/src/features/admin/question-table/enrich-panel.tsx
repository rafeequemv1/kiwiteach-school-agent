import { ApiCallError, ENRICH_FIELDS, type EnrichField, type EnrichScope } from '@kiwiteach/shared';
import { useState } from 'react';
import { errorMessage, t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { excerpt } from './table-rows';
import { useEnrichJob, useEnrichPreview } from './use-question-table';

const failure = (err: unknown) =>
  err instanceof ApiCallError ? (errorMessage(err.code) ?? err.message) : t('error.generic');

/**
 * Bulk AI enrichment (the old QuestionBankEnrichPanel): pick the fields to
 * fill, preview what the model would write for a few questions (nothing is
 * saved), then run it as a background job that fills only blank fields.
 * The log lists every value written.
 */
export function EnrichPanel({ scope }: { scope: EnrichScope }) {
  const [fields, setFields] = useState<EnrichField[]>(['difficulty', 'topic', 'time']);
  const preview = useEnrichPreview();
  const { job, log, start, stop } = useEnrichJob(scope);
  const running = job?.status === 'running';
  const toggle = (f: EnrichField) =>
    setFields((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  const where = 'chapterId' in scope ? t('enrich.scopeChapter') : t('enrich.scopeCollection');

  return (
    <section
      aria-label={t('qtable.enrich')}
      className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4"
    >
      <div className="grid gap-1">
        <h2 className="font-semibold">{t('qtable.enrich')}</h2>
        <p className="text-kiwi-muted text-sm">{t('enrich.about', { where })}</p>
      </div>
      <fieldset className="flex flex-wrap gap-3">
        <legend className="sr-only">{t('enrich.fields')}</legend>
        {ENRICH_FIELDS.map((f) => (
          <label key={f} className="flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={fields.includes(f)}
              disabled={running}
              onChange={() => toggle(f)}
            />
            {t(`enrich.field.${f}`)}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <QuietButton
          className="border border-kiwi-border"
          disabled={fields.length === 0 || preview.isPending}
          onClick={() => preview.mutate({ scope, fields, sample: 3 })}
        >
          {preview.isPending ? t('enrich.previewing') : t('enrich.preview')}
        </QuietButton>
        {running ? (
          <QuietButton className="border border-kiwi-border" onClick={() => stop.mutate()}>
            {t('enrich.stop')}
          </QuietButton>
        ) : (
          <Button
            disabled={fields.length === 0 || start.isPending}
            onClick={() => start.mutate(fields)}
          >
            {t('enrich.run')}
          </Button>
        )}
      </div>
      {(preview.error || start.error || stop.error) && (
        <p role="alert" className="text-rose-600 text-sm">
          {failure(preview.error ?? start.error ?? stop.error)}
        </p>
      )}
      {preview.data && (
        <div className="grid gap-2 rounded-xl bg-kiwi-surface-muted p-3 text-sm">
          <p>
            {t('enrich.counts', { total: preview.data.total, todo: preview.data.todo })}{' '}
            {Object.entries(preview.data.blanks)
              .map(([f, n]) => `${t(`enrich.field.${f as EnrichField}`)}: ${n}`)
              .join(' · ')}
          </p>
          {preview.data.samples.map((s) => (
            <div key={s.questionId} className="grid gap-0.5 border-kiwi-border border-t pt-2">
              <p className="text-kiwi-muted text-xs">{excerpt(s.questionText, 120)}</p>
              <p className="text-xs">
                {Object.keys(s.fills).length === 0
                  ? t('enrich.nothing')
                  : Object.entries(s.fills)
                      .map(
                        ([f, v]) =>
                          `${t(`enrich.field.${f as EnrichField}`)}: ${excerpt(String(v), 80)}`,
                      )
                      .join(' · ')}
              </p>
            </div>
          ))}
        </div>
      )}
      {job && (
        <p role="status" className="text-sm">
          {t(`enrich.status.${job.status}`)} ·{' '}
          {t('enrich.progress', {
            done: job.done,
            filled: job.found,
            left: job.remaining ?? '…',
          })}
          {job.error && job.status !== 'running' && ` · ${job.error}`}
        </p>
      )}
      {log.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-kiwi-muted">
            {t('enrich.log', { count: log.length })}
          </summary>
          <ul className="mt-2 grid max-h-64 gap-1 overflow-y-auto">
            {log.map((e, i) => (
              <li
                key={`${e.questionId}-${e.field}-${i}`}
                className="grid grid-cols-[8rem_1fr] gap-2"
              >
                <span className="text-kiwi-muted">
                  {e.field === 'none'
                    ? t('enrich.nothing')
                    : t(`enrich.field.${e.field as EnrichField}`)}
                </span>
                <span className="truncate">
                  {e.value ? `${excerpt(e.value, 80)} — ` : ''}
                  <span className="text-kiwi-muted">{excerpt(e.questionText, 80)}</span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
