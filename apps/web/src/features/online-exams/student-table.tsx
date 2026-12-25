import {
  type AttemptResult,
  type ExamSummary,
  integrityTotal,
  type StudentResult,
} from '@kiwiteach/shared';
import { ChevronDown, ChevronRight, ShieldAlert } from 'lucide-react';
import { Fragment, useState } from 'react';
import { t } from '../../i18n';
import { clock } from '../online-tests/exam-runner';

/** The students of one online test: latest attempt, best score, integrity, earlier attempts. */

const TH = 'px-3 py-2 text-left font-medium text-kiwi-muted text-xs whitespace-nowrap';
const TD = 'px-3 py-2 whitespace-nowrap tabular-nums';

function statusText(s: AttemptResult) {
  if (s.status === 'in_progress') return t('exams.writing');
  if (s.submittedBy === 'integrity') return t('exams.autoSubmitted');
  return s.submittedBy === 'time' ? t('exams.timeUp') : t('exams.finished');
}

/** Total events, with each kind spelled out on hover and for screen readers. */
function IntegrityCell({ a }: { a: AttemptResult }) {
  if (!a.integrity) return <td className={TD}>—</td>;
  const total = integrityTotal(a.integrity);
  const detail = t('exams.integrityDetail', {
    fullscreen: a.integrity.fullscreenExits,
    tabs: a.integrity.tabSwitches,
    clipboard: a.integrity.clipboard,
  });
  return (
    <td className={TD} title={detail}>
      <span
        className={`inline-flex items-center gap-1 ${total > 0 ? 'text-amber-700 dark:text-amber-400' : ''}`}
      >
        {total > 0 && <ShieldAlert aria-hidden="true" className="size-3.5" />}
        {total}
        <span className="sr-only">{detail}</span>
      </span>
      {total > 0 && (
        <span className="ml-2 text-kiwi-muted text-xs">
          {a.integrity.fullscreenExits}/{a.integrity.tabSwitches}/{a.integrity.clipboard}
        </span>
      )}
    </td>
  );
}

function Cells({ a }: { a: AttemptResult }) {
  return (
    <>
      <td className={TD}>{statusText(a)}</td>
      <td className={`${TD} font-semibold`}>{a.score ?? '—'}</td>
      <td className={TD}>
        {a.correct ?? '—'}
        {a.partial ? (
          <span className="ml-1 text-kiwi-muted text-xs">
            {t('exams.partly', { n: a.partial })}
          </span>
        ) : null}
      </td>
      <td className={TD}>{a.wrong ?? '—'}</td>
      <td className={TD}>{a.unattempted ?? '—'}</td>
      <td className={TD}>{a.submittedAt ? clock(a.submittedAt - a.startedAt) : '—'}</td>
      <IntegrityCell a={a} />
    </>
  );
}

export function StudentTable({ exam, students }: { exam: ExamSummary; students: StudentResult[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const retakes = exam.maxAttempts > 1;
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });
  return (
    <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-kiwi-surface">
      <table className="w-full text-sm">
        <thead className="border-kiwi-border border-b">
          <tr>
            <th className={TH}>{t('exams.col.student')}</th>
            {retakes && <th className={TH}>{t('exams.col.attempt')}</th>}
            {retakes && <th className={TH}>{t('exams.col.best')}</th>}
            <th className={TH}>{t('exams.col.status')}</th>
            <th className={TH}>{retakes ? t('exams.col.latest') : t('exams.col.score')}</th>
            <th className={TH}>{t('exams.col.right')}</th>
            <th className={TH}>{t('exams.col.wrong')}</th>
            <th className={TH}>{t('exams.col.blank')}</th>
            <th className={TH}>{t('exams.col.time')}</th>
            <th className={TH} title={t('exams.integrityHint')}>
              {t('exams.col.integrity')}
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s, i) => (
            <Fragment key={i}>
              <tr className="border-kiwi-border border-b last:border-0">
                <td className="max-w-56 truncate px-3 py-2 font-medium">
                  {s.previous.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => toggle(i)}
                      aria-expanded={open.has(i)}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      {open.has(i) ? (
                        <ChevronDown aria-hidden="true" className="size-4" />
                      ) : (
                        <ChevronRight aria-hidden="true" className="size-4" />
                      )}
                      {s.studentName}
                    </button>
                  ) : (
                    s.studentName
                  )}
                </td>
                {retakes && (
                  <td className={TD}>
                    {s.attemptNo}/{exam.maxAttempts}
                  </td>
                )}
                {retakes && <td className={`${TD} font-semibold`}>{s.bestScore ?? '—'}</td>}
                <Cells a={s} />
              </tr>
              {open.has(i) &&
                s.previous.map((p) => (
                  <tr key={p.attemptNo} className="border-kiwi-border border-b bg-kiwi-hover/50">
                    <td className="px-3 py-2 pl-9 text-kiwi-muted text-xs">
                      {t('exams.attemptN', { n: p.attemptNo })}
                    </td>
                    <td className={TD}>
                      {p.attemptNo}/{exam.maxAttempts}
                    </td>
                    <td className={TD} />
                    <Cells a={p} />
                  </tr>
                ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
