import {
  type ExamSummary,
  examRunning,
  formatExamCode,
  type StudentResult,
} from '@kiwiteach/shared';
import { ArrowLeft, Copy, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { clock } from '../online-tests/exam-runner';
import { examLink } from '../online-tests/paths';
import { when } from '../online-tests/when';
import { failureText } from '../review/errors';
import { examState, STATE_TONE } from './exam-state';
import { NotStarted } from './not-started';
import { useDeleteExam, useExamResults } from './use-online-exams';

const TH = 'px-3 py-2 text-left font-medium text-kiwi-muted text-xs whitespace-nowrap';
const TD = 'px-3 py-2 whitespace-nowrap tabular-nums';

/** The code and link to give students, with a copy button. */
function Share({ exam }: { exam: ExamSummary }) {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const link = examLink(exam.code);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }
  return (
    <section className="grid gap-2 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5">
      <h2 className="text-kiwi-muted text-sm">{t('exams.code')}</h2>
      <p className="font-mono font-semibold text-3xl tracking-wider">{formatExamCode(exam.code)}</p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 max-w-full truncate rounded-lg bg-kiwi-hover px-2 py-1 text-xs">
          {link}
        </code>
        <QuietButton onClick={copy} className="inline-flex items-center gap-1">
          <Copy aria-hidden="true" className="size-4" />
          {copied === 'yes' ? t('exams.copied') : t('exams.copyLink')}
        </QuietButton>
      </div>
      {copied === 'failed' && <p className="text-kiwi-danger text-sm">{t('exams.copyFailed')}</p>}
      <p className="text-kiwi-muted text-sm">{t('exams.shareHint')}</p>
    </section>
  );
}

function statusText(s: StudentResult) {
  if (s.status === 'in_progress') return t('exams.writing');
  return s.submittedBy === 'time' ? t('exams.timeUp') : t('exams.finished');
}

/** One online test for its teacher: share it, watch students start and finish, see results. */
export function ExamResults({
  schoolId,
  examId,
  isAdmin,
  onBack,
}: {
  schoolId: string;
  examId: string;
  /** Only school admins may delete an online test (and its results). */
  isAdmin: boolean;
  onBack: () => void;
}) {
  const results = useExamResults(schoolId, examId);
  const remove = useDeleteExam(schoolId);
  const back = (
    <QuietButton onClick={onBack} className="inline-flex items-center gap-1 justify-self-start">
      <ArrowLeft aria-hidden="true" className="size-4" />
      {t('exams.back')}
    </QuietButton>
  );

  if (results.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (results.isError) {
    return (
      <div className="mx-auto grid w-full max-w-4xl gap-4 p-4 sm:p-6">
        {back}
        <p role="alert">{failureText(results.error) ?? t('exams.notFound')}</p>
      </div>
    );
  }
  const { exam, students, questions, notStarted } = results.data;
  const state = examState(exam);
  const graded = students.filter((s) => s.score !== null);
  const average = graded.length
    ? Math.round((graded.reduce((sum, s) => sum + (s.score ?? 0), 0) / graded.length) * 10) / 10
    : null;

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6">
      {back}
      <header className="flex flex-wrap items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-1">
          <h1 className="font-semibold text-xl tracking-tight">{exam.name}</h1>
          <p className="text-kiwi-muted text-sm">
            {t('exams.meta', {
              count: exam.questionCount,
              duration: exam.durationMinutes,
              window: `${when(exam.opensAt)} – ${when(exam.closesAt)}`,
            })}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 font-medium text-xs ${STATE_TONE[state]}`}>
          {t(`exams.state.${state}`)}
        </span>
      </header>

      {state !== 'closed' && <Share exam={exam} />}

      <section className="grid gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="font-semibold">{t('exams.students')}</h2>
          <span className="text-kiwi-muted text-sm">
            {t('exams.counts', { started: exam.started, submitted: exam.submitted })}
            {average !== null && ` · ${t('exams.average', { score: average, max: exam.maxScore })}`}
          </span>
        </div>
        {students.length === 0 ? (
          <p className="text-kiwi-muted text-sm">{t('exams.noStudents')}</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-kiwi-surface">
            <table className="w-full text-sm">
              <thead className="border-kiwi-border border-b">
                <tr>
                  <th className={TH}>{t('exams.col.student')}</th>
                  <th className={TH}>{t('exams.col.status')}</th>
                  <th className={TH}>{t('exams.col.score')}</th>
                  <th className={TH}>{t('exams.col.right')}</th>
                  <th className={TH}>{t('exams.col.wrong')}</th>
                  <th className={TH}>{t('exams.col.blank')}</th>
                  <th className={TH}>{t('exams.col.time')}</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={i} className="border-kiwi-border border-b last:border-0">
                    <td className="max-w-56 truncate px-3 py-2 font-medium">{s.studentName}</td>
                    <td className={TD}>{statusText(s)}</td>
                    <td className={`${TD} font-semibold`}>{s.score ?? '—'}</td>
                    <td className={TD}>{s.correct ?? '—'}</td>
                    <td className={TD}>{s.wrong ?? '—'}</td>
                    <td className={TD}>{s.unattempted ?? '—'}</td>
                    <td className={TD}>
                      {s.submittedAt ? clock(s.submittedAt - s.startedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <NotStarted students={notStarted} />

      {graded.length > 0 && (
        <section className="grid gap-2">
          <h2 className="font-semibold">{t('exams.questions')}</h2>
          <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-kiwi-surface">
            <table className="w-full text-sm">
              <thead className="border-kiwi-border border-b">
                <tr>
                  <th className={TH}>#</th>
                  <th className={TH}>{t('exams.col.question')}</th>
                  <th className={TH}>{t('exams.col.answered')}</th>
                  <th className={TH}>{t('exams.col.correctPct')}</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q) => {
                  const pct = q.answered ? Math.round((q.correct / q.answered) * 100) : null;
                  return (
                    <tr key={q.questionId} className="border-kiwi-border border-b last:border-0">
                      <td className={TD}>{q.number}</td>
                      <td className="max-w-md truncate px-3 py-2">{q.questionText}</td>
                      <td className={TD}>{q.answered}</td>
                      <td className={`${TD} ${pct !== null && pct < 40 ? 'text-kiwi-danger' : ''}`}>
                        {pct === null ? '—' : `${pct}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {isAdmin && (
        <DeleteExam
          running={examRunning(exam, Date.now() / 1000)}
          pending={remove.isPending}
          error={remove.error}
          onDelete={() => remove.mutate(exam.id, { onSuccess: onBack })}
        />
      )}
    </div>
  );
}

/** Delete, with a confirmation step; not while students may still be writing. */
function DeleteExam({
  running,
  pending,
  error,
  onDelete,
}: {
  running: boolean;
  pending: boolean;
  error: unknown;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 border-kiwi-border border-t pt-4">
      {running ? (
        <p className="text-kiwi-muted text-sm">{t('exams.deleteWhenClosed')}</p>
      ) : confirming ? (
        <>
          <Button onClick={onDelete} disabled={pending}>
            {t('exams.deleteConfirm')}
          </Button>
          <QuietButton onClick={() => setConfirming(false)}>{t('common.cancel')}</QuietButton>
        </>
      ) : (
        <QuietButton onClick={() => setConfirming(true)} className="inline-flex items-center gap-1">
          <Trash2 aria-hidden="true" className="size-4" />
          {t('exams.delete')}
        </QuietButton>
      )}
      {error ? <p className="text-kiwi-danger text-sm">{failureText(error)}</p> : null}
    </div>
  );
}
