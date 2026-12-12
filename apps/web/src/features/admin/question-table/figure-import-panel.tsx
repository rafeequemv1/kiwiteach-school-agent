import { ApiCallError, type FigureJob, type ResponseOf, type routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { errorMessage, t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { FigureIssues } from './figure-issues';
import { useFigureCheck, useFigureJob } from './use-figure-import';

type Check = ResponseOf<typeof routes.figureCheck>;

const failure = (err: unknown) =>
  err instanceof ApiCallError ? (errorMessage(err.code) ?? err.message) : t('error.generic');

/**
 * Admin > Question table > Figures: find figures that still load from
 * outside websites (dry run), copy them all into our storage as a
 * background job that survives closing the page, and list the broken ones
 * with a link to each question's editor.
 */
export function FigureImportPanel({ onEditQuestion }: { onEditQuestion: (id: string) => void }) {
  const check = useFigureCheck();
  const { job, start, stop } = useFigureJob();
  const [retry, setRetry] = useState(false);
  const running = job?.status === 'running';

  return (
    <section
      aria-label={t('figimport.title')}
      className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4"
    >
      <div className="grid gap-1">
        <h2 className="font-semibold">{t('figimport.title')}</h2>
        <p className="text-kiwi-muted text-sm">{t('figimport.about')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <QuietButton
          className="border border-kiwi-border"
          disabled={check.isPending}
          onClick={() => check.mutate()}
        >
          {check.isPending ? t('figimport.checking') : t('figimport.check')}
        </QuietButton>
        {running ? (
          <QuietButton className="border border-kiwi-border" onClick={() => stop.mutate()}>
            {t('figimport.stop')}
          </QuietButton>
        ) : (
          <Button disabled={start.isPending} onClick={() => start.mutate(retry)}>
            {t('figimport.copy')}
          </Button>
        )}
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={retry}
            disabled={running}
            onChange={(e) => setRetry(e.target.checked)}
          />
          {t('figimport.retry')}
        </label>
      </div>
      {(check.error || start.error || stop.error) && (
        <p role="alert" className="text-rose-600 text-sm">
          {failure(check.error ?? start.error ?? stop.error)}
        </p>
      )}
      {job && <JobLine job={job} />}
      {check.data && <CheckResult result={check.data} />}
      <FigureIssues tick={job?.updatedAt ?? 0} onEditQuestion={onEditQuestion} />
    </section>
  );
}

function JobLine({ job }: { job: FigureJob }) {
  const vars = {
    copied: job.copied,
    broken: job.broken,
    source: job.source ? t(`figimport.source.${job.source}`) : '',
    error: job.error ?? '',
  };
  return (
    <p className="text-sm" aria-live="polite">
      {t(`figimport.job.${job.status}`, vars)}
    </p>
  );
}

function CheckResult({ result }: { result: Check }) {
  return (
    <div className="grid gap-3 text-sm">
      <p>
        {t('figimport.summary', {
          external: result.external,
          rows: result.rows,
          scanned: result.scanned,
          stored: result.alreadyStored,
        })}
      </p>
      {result.truncated && <p className="text-kiwi-muted">{t('figimport.truncated')}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <h3 className="font-medium">{t('figimport.bySource')}</h3>
          <ul className="text-kiwi-muted">
            {Object.entries(result.bySource).map(([source, count]) => (
              <li key={source}>
                {t(`figimport.source.${source as 'bank'}`)}: {count}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-medium">{t('figimport.byHost')}</h3>
          <ul className="text-kiwi-muted">
            {result.byHost.map((h) => (
              <li key={h.host} className="truncate">
                {h.host}: {h.count}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {result.probes.length > 0 && (
        <div>
          <h3 className="font-medium">{t('figimport.probes')}</h3>
          <ul className="grid gap-1">
            {result.probes.map((p) => (
              <li key={p.url} className="flex min-w-0 flex-wrap gap-2">
                <span className="min-w-0 truncate font-mono text-xs">{p.url}</span>
                <span className={p.ok ? 'text-emerald-700' : 'text-rose-600'}>
                  {p.ok || !p.reason ? t('figimport.probeOk') : t(`figimport.reason.${p.reason}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
