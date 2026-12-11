import type { StudentReportResponse, SubjectTally } from '@kiwiteach/shared';
import { ArrowLeft, Printer } from 'lucide-react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { shortDate } from '../class-tests/test-list';
import { usePath } from '../shell/route';
import { classReportPath, STUDENTS_PATH } from '../students/paths';
import { percent } from './csv';
import { useStudentReport } from './use-reports';

type Attempt = StudentReportResponse['attempts'][number];

/** One student's online tests: totals, trend, subjects and every test. */
export function StudentReport({ schoolId, studentId }: { schoolId: string; studentId: string }) {
  const [, navigate] = usePath();
  const report = useStudentReport(schoolId, studentId);
  if (report.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (report.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('students.loadFailed')}
          <Button onClick={() => report.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const { student, className, attempts } = report.data;
  const pcts = attempts.map((a) => percent(a.score, a.maxScore) ?? 0);
  const back = student.classId
    ? () => navigate(classReportPath(schoolId, student.classId as string))
    : () => navigate(`${STUDENTS_PATH}/${schoolId}`);

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6 print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <QuietButton onClick={back} className="inline-flex items-center gap-1">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {student.classId ? t('reports.backToClass') : t('reports.backToStudents')}
        </QuietButton>
        <QuietButton
          onClick={() => window.print()}
          className="ml-auto inline-flex items-center gap-1"
        >
          <Printer aria-hidden="true" className="size-4" />
          {t('reports.print')}
        </QuietButton>
      </div>
      <header className="grid gap-1">
        <h1 className="font-semibold text-2xl tracking-tight">{student.name}</h1>
        <p className="text-kiwi-muted text-sm">
          {[className, student.rollNumber && `${t('students.col.roll')} ${student.rollNumber}`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </header>

      {!student.joined && (
        <p className="rounded-xl border border-kiwi-border bg-kiwi-surface p-4 text-sm">
          {t('reports.notJoined')}
        </p>
      )}
      {attempts.length === 0 ? (
        student.joined && <p className="text-kiwi-muted text-sm">{t('reports.noAttempts')}</p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-3">
            <Stat label={t('reports.tests')} value={String(attempts.length)} />
            <Stat
              label={t('reports.averagePct')}
              value={`${Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length)}%`}
            />
            <Stat label={t('reports.best')} value={`${Math.max(...pcts)}%`} />
          </dl>
          {attempts.length > 1 && <Trend attempts={attempts} pcts={pcts} />}
          <Subjects attempts={attempts} />
          <History attempts={attempts} />
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5 rounded-xl border border-kiwi-border bg-kiwi-surface p-3 sm:p-4">
      <dt className="text-kiwi-muted text-xs">{label}</dt>
      <dd className="font-semibold text-2xl tabular-nums">{value}</dd>
    </div>
  );
}

/** Percent score per test, oldest first, as a line on a 0–100 scale. */
function Trend({ attempts, pcts }: { attempts: Attempt[]; pcts: number[] }) {
  const w = 600;
  const h = 160;
  const pad = 24;
  const x = (i: number) => pad + (i * (w - 2 * pad)) / Math.max(1, pcts.length - 1);
  const y = (p: number) => h - pad - (Math.max(0, p) * (h - 2 * pad)) / 100;
  const points = pcts.map((p, i) => `${x(i)},${y(p)}`).join(' ');
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">{t('reports.trend')}</h2>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={attempts.map((a, i) => `${a.examName}: ${pcts[i]}%`).join(', ')}
        className="w-full rounded-xl border border-kiwi-border bg-kiwi-surface text-brand-500"
      >
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line x1={pad} x2={w - pad} y1={y(g)} y2={y(g)} className="stroke-kiwi-border" />
            <text x={4} y={y(g) + 4} className="fill-kiwi-muted text-[10px]">
              {g}
            </text>
          </g>
        ))}
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth={2.5} />
        {pcts.map((p, i) => (
          <circle key={attempts[i]?.examId} cx={x(i)} cy={y(p)} r={4} fill="currentColor" />
        ))}
      </svg>
    </section>
  );
}

/** Right, wrong and blank answers per subject, across all tests. */
function Subjects({ attempts }: { attempts: Attempt[] }) {
  const totals = new Map<string, SubjectTally>();
  for (const a of attempts) {
    for (const [name, s] of Object.entries(a.subjects)) {
      const sum = totals.get(name) ?? { correct: 0, wrong: 0, unattempted: 0 };
      sum.correct += s.correct;
      sum.wrong += s.wrong;
      sum.unattempted += s.unattempted;
      totals.set(name, sum);
    }
  }
  if (totals.size === 0) return null;
  return (
    <section className="grid gap-3">
      <h2 className="font-semibold">{t('reports.subjects')}</h2>
      <ul className="grid gap-3">
        {[...totals].map(([name, s]) => {
          const all = s.correct + s.wrong + s.unattempted || 1;
          return (
            <li key={name} className="grid gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{name}</span>
                <span className="text-kiwi-muted text-xs">
                  {t('reports.subjectLine', {
                    correct: s.correct,
                    wrong: s.wrong,
                    blank: s.unattempted,
                  })}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="flex h-3 overflow-hidden rounded-full bg-kiwi-hover"
              >
                <span className="bg-brand-500" style={{ width: `${(s.correct / all) * 100}%` }} />
                <span
                  className="bg-kiwi-danger/70"
                  style={{ width: `${(s.wrong / all) * 100}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function History({ attempts }: { attempts: Attempt[] }) {
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">{t('reports.history')}</h2>
      <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-kiwi-surface">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead className="bg-kiwi-hover text-kiwi-muted text-xs">
            <tr>
              <th className="px-3 py-2 font-medium">{t('reports.col.test')}</th>
              <th className="px-3 py-2 font-medium">{t('reports.col.date')}</th>
              <th className="px-3 py-2 text-right font-medium">{t('reports.col.score')}</th>
              <th className="px-3 py-2 text-right font-medium">%</th>
            </tr>
          </thead>
          <tbody>
            {[...attempts].reverse().map((a) => (
              <tr key={a.examId} className="border-kiwi-border border-t">
                <td className="px-3 py-2 font-medium">{a.examName}</td>
                <td className="px-3 py-2 text-kiwi-muted">{shortDate(a.submittedAt)}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {a.score}/{a.maxScore}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {percent(a.score, a.maxScore)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
