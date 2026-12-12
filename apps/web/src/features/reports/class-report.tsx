import type { SchoolClass } from '@kiwiteach/shared';
import { Download } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { shortDate } from '../class-tests/test-list';
import { SELECT } from '../question-bank/chapter-picker';
import { usePath } from '../shell/route';
import { studentReportPath } from '../students/paths';
import { averagePercent, classReportCsv, percent } from './csv';
import { PaperTag } from './paper-tag';
import { useClassReport } from './use-reports';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Shade a score cell by how well it went: low, middle, high. */
function tone(p: number | null): string {
  if (p === null) return 'text-kiwi-muted';
  if (p >= 75) return 'bg-brand-500/15';
  if (p < 40) return 'bg-kiwi-danger/10';
  return '';
}

const mean = (values: number[]) =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;

/** A class's online tests: one row a student, one column a test. */
export function ClassReport({
  schoolId,
  classes,
  classId,
  onClass,
}: {
  schoolId: string;
  classes: SchoolClass[];
  classId: string;
  onClass: (classId: string) => void;
}) {
  const [, navigate] = usePath();
  const report = useClassReport(schoolId, classId);

  const header = (
    <div className="flex flex-wrap items-center gap-3">
      <h1 className="font-semibold text-xl tracking-tight">{t('section.reports')}</h1>
      <label className="flex items-center gap-2 text-kiwi-muted text-sm">
        <span className="sr-only">{t('students.col.class')}</span>
        <select className={SELECT} value={classId} onChange={(e) => onClass(e.target.value)}>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {report.data && report.data.exams.length > 0 && (
        <QuietButton
          className="ml-auto inline-flex items-center gap-1"
          onClick={() =>
            download(`${report.data.class.name} results.csv`, classReportCsv(report.data))
          }
        >
          <Download aria-hidden="true" className="size-4" />
          {t('reports.downloadCsv')}
        </QuietButton>
      )}
    </div>
  );

  let body: ReactNode;
  if (report.isPending) body = <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  else if (report.isError) {
    body = (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('students.loadFailed')}
          <Button onClick={() => report.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  } else if (report.data.exams.length === 0) {
    body = (
      <p className="rounded-2xl border border-kiwi-border border-dashed p-8 text-center text-kiwi-muted text-sm">
        {t('reports.noExams')}
      </p>
    );
  } else {
    const { exams, students } = report.data;
    const examAverage = exams.map((e) =>
      mean(
        students
          .map((s) => percent(s.scores[e.id], e.maxScore))
          .filter((p): p is number => p !== null),
      ),
    );
    body = (
      <div className="overflow-x-auto rounded-xl border border-kiwi-border bg-kiwi-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-kiwi-hover text-kiwi-muted text-xs">
            <tr>
              <th className="px-3 py-2 font-medium">{t('students.col.roll')}</th>
              <th className="min-w-40 px-3 py-2 font-medium">{t('students.col.name')}</th>
              {exams.map((e) => (
                <th key={e.id} className="min-w-28 px-3 py-2 text-right align-bottom font-medium">
                  <span className="block font-semibold text-kiwi-text">
                    {e.name}
                    {e.kind === 'paper' && <PaperTag />}
                  </span>
                  <span className="block font-normal">
                    {shortDate(e.opensAt)} · /{e.maxScore}
                  </span>
                </th>
              ))}
              <th className="px-3 py-2 text-right font-medium">{t('reports.average')}</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const avg = averagePercent(s.scores, exams);
              return (
                <tr key={s.id} className="border-kiwi-border border-t">
                  <td className="px-3 py-2 tabular-nums">{s.rollNumber ?? '—'}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="text-left font-medium hover:underline"
                      onClick={() => navigate(studentReportPath(schoolId, s.id))}
                    >
                      {s.name}
                    </button>
                  </td>
                  {exams.map((e) => {
                    const score = s.scores[e.id];
                    const p = percent(score, e.maxScore);
                    return (
                      <td key={e.id} className={`px-3 py-2 text-right tabular-nums ${tone(p)}`}>
                        {score === undefined ? (
                          <span title={t('reports.notTaken')}>
                            —<span className="sr-only">{t('reports.notTaken')}</span>
                          </span>
                        ) : (
                          score
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {avg === null ? '—' : `${avg}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-kiwi-border-strong border-t-2 bg-kiwi-hover/50 text-xs">
            <tr>
              <th scope="row" colSpan={2} className="px-3 py-2 text-left font-medium">
                {t('reports.classAverage')}
              </th>
              {examAverage.map((avg, i) => (
                <td key={exams[i]?.id} className="px-3 py-2 text-right font-semibold tabular-nums">
                  {avg === null ? '—' : `${avg}%`}
                </td>
              ))}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      {header}
      {body}
    </div>
  );
}
