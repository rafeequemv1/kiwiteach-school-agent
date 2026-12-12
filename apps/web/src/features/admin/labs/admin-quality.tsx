import type { QualityFinding } from '@kiwiteach/shared';
import { useRef, useState } from 'react';
import { t } from '../../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../../workspace';
import { useRetire } from '../../question-bank/tools/use-content';
import { failureText } from '../../review/errors';
import { QuestionEdit } from '../../review/question-edit';
import { Card } from '../../settings/card';
import { ScopePicker, useScope } from './scope-picker';
import {
  useQualityFindings,
  useQualityQuestion,
  useQualityRun,
  useResolveFinding,
} from './use-labs';

type Status = 'open' | 'fixed' | 'dismissed';
const STATUSES: Status[] = ['open', 'fixed', 'dismissed'];

const SEVERITY: Record<QualityFinding['severity'], string> = {
  high: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  medium: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  low: 'border-kiwi-border bg-kiwi-surface-muted text-kiwi-muted',
};

/**
 * Admin → Quality check: an AI review of a chapter's questions (answer,
 * ambiguity, formatting, syllabus), run in batches while the page is open.
 * Each finding opens the question editor, retires the question, or is marked
 * fixed or dismissed.
 */
export function AdminQuality() {
  const [scope, setScope] = useScope();
  return (
    <div className="grid min-w-0 gap-4">
      <Card title={t('labs.quality.title')}>
        <p className="text-kiwi-muted text-sm">{t('labs.quality.hint')}</p>
        <ScopePicker scope={scope} onChange={setScope} />
      </Card>
      {scope.chapterId && <ChapterQuality key={scope.chapterId} chapterId={scope.chapterId} />}
    </div>
  );
}

function ChapterQuality({ chapterId }: { chapterId: string }) {
  const [status, setStatus] = useState<Status>('open');
  const since = useRef<number | undefined>(undefined);
  const [sinceShown, setSinceShown] = useState<number | undefined>(undefined);
  const findings = useQualityFindings(chapterId, status, sinceShown);
  const run = useQualityRun(chapterId, since);
  const data = findings.data;

  function checkAllAgain() {
    const now = Math.floor(Date.now() / 1000);
    since.current = now;
    setSinceShown(now);
    run.start();
  }

  return (
    <Card title={t('labs.quality.findings')}>
      {data && (
        <p className="text-sm">
          {t('labs.quality.progress', { checked: data.checked, total: data.total })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {run.running ? (
          <button type="button" className={LIGHT_BUTTON} onClick={run.stop}>
            {t('labs.coverage.stop')}
          </button>
        ) : (
          <>
            <button
              type="button"
              className={DARK_BUTTON}
              disabled={!data || data.checked >= data.total}
              onClick={run.start}
            >
              {t('labs.quality.run')}
            </button>
            <button
              type="button"
              className={LIGHT_BUTTON}
              disabled={!data || data.total === 0}
              onClick={checkAllAgain}
            >
              {t('labs.quality.again')}
            </button>
          </>
        )}
        {run.running && (
          <span className="text-kiwi-muted text-xs">
            {t('labs.coverage.running', {
              left: run.remaining ?? (data ? data.total - data.checked : 0),
            })}
          </span>
        )}
        <span className="ml-auto flex gap-1" role="tablist">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={status === s}
              className={status === s ? DARK_BUTTON : LIGHT_BUTTON}
              onClick={() => setStatus(s)}
            >
              {t(`labs.quality.status.${s}`)}
            </button>
          ))}
        </span>
      </div>
      {run.error != null && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(run.error)}
        </p>
      )}
      {findings.isError && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(findings.error)}
        </p>
      )}
      {data && data.findings.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('labs.quality.none')}</p>
      )}
      <ul className="grid gap-3">
        {data?.findings.map((f) => (
          <FindingRow key={f.id} finding={f} />
        ))}
      </ul>
    </Card>
  );
}

function FindingRow({ finding }: { finding: QualityFinding }) {
  const [editing, setEditing] = useState(false);
  const resolve = useResolveFinding();
  const retire = useRetire();
  const question = useQualityQuestion(editing ? finding.questionId : null);
  const busy = resolve.isPending || retire.isPending;
  const setStatus = (status: Status) => resolve.mutate({ id: finding.id, status });
  return (
    <li className="grid gap-2 rounded-md border border-kiwi-border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-full border px-2 py-0.5 ${SEVERITY[finding.severity]}`}>
          {t(`labs.quality.severity.${finding.severity}`)}
        </span>
        <span className="rounded-full border border-kiwi-border px-2 py-0.5 text-kiwi-muted">
          {t(`labs.quality.category.${finding.category}`)}
        </span>
      </div>
      <p className="font-medium">{finding.note}</p>
      <p className="line-clamp-3 text-kiwi-muted">{finding.questionText}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={LIGHT_BUTTON} onClick={() => setEditing((v) => !v)}>
          {t('labs.quality.edit')}
        </button>
        {finding.status === 'open' ? (
          <>
            <button
              type="button"
              className={LIGHT_BUTTON}
              disabled={busy}
              onClick={() =>
                retire.mutate(
                  {
                    questionIds: [finding.questionId],
                    reason:
                      finding.category === 'syllabus'
                        ? 'out_of_syllabus'
                        : finding.category === 'answer'
                          ? 'wrong'
                          : 'other',
                  },
                  { onSuccess: () => setStatus('fixed') },
                )
              }
            >
              {t('labs.quality.retire')}
            </button>
            <button
              type="button"
              className={LIGHT_BUTTON}
              disabled={busy}
              onClick={() => setStatus('fixed')}
            >
              {t('labs.quality.markFixed')}
            </button>
            <button
              type="button"
              className={LIGHT_BUTTON}
              disabled={busy}
              onClick={() => setStatus('dismissed')}
            >
              {t('labs.quality.dismiss')}
            </button>
          </>
        ) : (
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={busy}
            onClick={() => setStatus('open')}
          >
            {t('labs.quality.reopen')}
          </button>
        )}
      </div>
      {(resolve.error || retire.error || question.error) && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(resolve.error ?? retire.error ?? question.error)}
        </p>
      )}
      {editing && question.data && (
        <QuestionEdit question={question.data.question} onClose={() => setEditing(false)} />
      )}
    </li>
  );
}
