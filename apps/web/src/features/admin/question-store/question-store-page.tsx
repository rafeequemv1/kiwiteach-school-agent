import { ApiCallError } from '@kiwiteach/shared';
import { type ChangeEvent, useState } from 'react';
import { errorMessage, t } from '../../../i18n';
import { AdminToolbar, Metric, PANEL, PRIMARY, TD, TH, THEAD, ToolbarTitle } from '../admin-kit';
import { type ImportResult, useStoreExams, useStoreImport } from './use-question-store';

const failure = (err: unknown) =>
  err instanceof ApiCallError
    ? (errorMessage(err.code) ?? err.message)
    : err instanceof SyntaxError
      ? t('qstore.badJson')
      : t('error.generic');

/** Rows of the result that need a look: drafts, render errors, notes, reused. */
const SHOWN = 100;

/**
 * Admin > Question store (decision 0028): every exam with its papers and
 * questions, and uploading a JSON file to the import endpoint. A file with a
 * `paper` is a past-year paper (source "pyq"); without one it is a set of
 * bank questions (source "kiwiteach" or "ai") for an exam's chapters.
 */
export function AdminQuestionStore() {
  const exams = useStoreExams();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const upload = useStoreImport((done, total) => setProgress({ done, total }));
  const [fileName, setFileName] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const list = exams.data?.exams ?? [];
  const totalQuestions = list.reduce((n, e) => n + e.questions, 0);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileName(file.name);
    setReadError(null);
    setProgress(null);
    upload.reset();
    try {
      const body = JSON.parse(await file.text());
      upload.mutate(body);
    } catch (err) {
      setReadError(failure(err));
    }
  }

  return (
    <div className="grid gap-4">
      <AdminToolbar
        actions={
          <label className={`${PRIMARY} cursor-pointer`}>
            {upload.isPending ? t('qstore.uploading') : t('qstore.upload')}
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              disabled={upload.isPending}
              onChange={(e) => void onFile(e)}
            />
          </label>
        }
      >
        <ToolbarTitle title={t('qstore.title')} hint={t('qstore.hint')} />
        <Metric label={t('qstore.exams')} value={list.length} />
        <Metric label={t('qstore.questions')} value={totalQuestions} />
      </AdminToolbar>

      {exams.isError && <p className="text-rose-600 text-sm">{failure(exams.error)}</p>}
      {exams.isSuccess && totalQuestions === 0 && (
        <p className={`${PANEL} p-4 text-kiwi-muted text-sm`}>{t('qstore.empty')}</p>
      )}

      {list.length > 0 && (
        <div className={`${PANEL} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{t('qstore.exam')}</th>
                <th className={TH}>{t('qstore.slug')}</th>
                <th className={TH}>{t('qstore.papers')}</th>
                <th className={TH}>{t('qstore.questions')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id} className="border-kiwi-border border-t">
                  <td className={TD}>{e.name}</td>
                  <td className={`${TD} font-mono text-xs`}>{e.slug}</td>
                  <td className={TD}>{e.papers}</td>
                  <td className={TD}>{e.questions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section aria-label={t('qstore.result')} className={`${PANEL} grid gap-3 p-4`}>
        <h2 className="font-semibold text-sm">{t('qstore.result')}</h2>
        <p className="text-kiwi-muted text-xs">{t('qstore.format')}</p>
        {fileName && <p className="text-xs">{t('qstore.file', { name: fileName })}</p>}
        {upload.isPending && progress && (
          <p className="text-kiwi-muted text-xs" aria-live="polite">
            {t('qstore.progress', { done: progress.done, total: progress.total })}
          </p>
        )}
        {(readError ?? (upload.isError ? failure(upload.error) : null)) && (
          <p className="text-rose-600 text-sm" role="alert">
            {readError ?? failure(upload.error)}
          </p>
        )}
        {upload.data && <ImportSummary result={upload.data} />}
      </section>
    </div>
  );
}

function ImportSummary({ result }: { result: ImportResult }) {
  const c = result.counts;
  const renderErrors = result.questions.reduce((n, q) => n + q.renderErrors.length, 0);
  const flagged = result.questions.filter(
    (q) => q.status === 'draft' || q.renderErrors.length > 0 || q.notes.length > 0 || q.duplicateOf,
  );
  return (
    <div className="grid gap-3" aria-live="polite">
      <div className="flex flex-wrap gap-4">
        <Metric label={t('qstore.created')} value={c.created} />
        <Metric label={t('qstore.updated')} value={c.updated} />
        <Metric label={t('qstore.unchanged')} value={c.unchanged} />
        <Metric label={t('qstore.reused')} value={c.reused} />
        <Metric label={t('qstore.drafts')} value={c.drafts} />
        <Metric label={t('qstore.renderErrors')} value={renderErrors} />
      </div>
      {flagged.length === 0 ? (
        <p className="text-emerald-700 text-sm dark:text-emerald-400">{t('qstore.allGood')}</p>
      ) : (
        <ul className="grid max-h-96 gap-2 overflow-y-auto text-xs">
          {flagged.slice(0, SHOWN).map((q) => (
            <li
              key={`${q.id}-${q.number ?? ''}`}
              className="rounded-lg border border-kiwi-border p-2"
            >
              <p className="font-medium">
                {q.number !== null ? t('qstore.number', { n: q.number }) : q.id} ·{' '}
                {t(`qstore.outcome.${q.outcome}`)} · {q.status}
                {q.duplicateOf ? ` · ${t('qstore.sameAs', { id: q.duplicateOf })}` : ''}
              </p>
              {[...q.renderErrors, ...q.notes].map((m) => (
                <p key={m} className="text-kiwi-muted">
                  {m}
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
