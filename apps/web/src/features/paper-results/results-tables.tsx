import type { PaperResult, PaperResultsResponse } from '@kiwiteach/shared';
import { Trash2 } from 'lucide-react';
import { t } from '../../i18n';
import { Panel } from '../../workspace';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { useRoster } from '../students/use-students';
import { useDeleteResult, useEditResult } from './use-paper-results';

/** The results page's tables: totals, every sheet, and how each question went. */

const percent = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);
const TH = 'px-3 py-2 font-medium';
const TD = 'px-3 py-2 tabular-nums';

export function Summary({ data }: { data: PaperResultsResponse }) {
  const scores = data.results.map((r) => r.score);
  const max = data.results[0]?.maxScore ?? 0;
  const average = scores.reduce((a, b) => a + b, 0) / (scores.length || 1);
  const matched = data.results.filter((r) => r.studentId).length;
  const tiles = [
    { label: t('omr.sheets'), value: String(data.results.length) },
    { label: t('omr.matched'), value: `${matched} / ${data.results.length}` },
    { label: t('omr.average'), value: `${Math.round(average * 10) / 10} / ${max}` },
    { label: t('omr.highest'), value: String(Math.max(...scores)) },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {tiles.map((s) => (
        <div key={s.label} className="rounded-md border border-kiwi-border bg-kiwi-surface p-3">
          <p className="font-medium text-[11px] text-kiwi-muted uppercase tracking-wide">
            {s.label}
          </p>
          <p className="font-semibold text-kiwi-text text-lg tabular-nums">{s.value}</p>
        </div>
      ))}
    </div>
  );
}

/** Every sheet; an unmatched one offers the class's students to match it with. */
export function ResultsTable({ schoolId, data }: { schoolId: string; data: PaperResultsResponse }) {
  const edit = useEditResult(schoolId, data.test.id);
  const del = useDeleteResult(schoolId, data.test.id);
  const roster = useRoster(schoolId, data.classId, '');
  const taken = new Set(data.results.flatMap((r) => (r.studentId ? [r.studentId] : [])));
  const free = (roster.data?.students ?? []).filter((s) => !taken.has(s.id));
  const unmatched = data.results.filter((r) => !r.studentId);
  const rows = [...unmatched, ...data.results.filter((r) => r.studentId)];
  const error = edit.error ?? del.error;
  return (
    <Panel title={t('omr.results')}>
      {unmatched.length > 0 && (
        <p className="border-kiwi-border border-b bg-amber-50 px-3 py-2 text-amber-900 text-xs dark:bg-amber-950/40 dark:text-amber-200">
          {t('omr.unmatchedNote', { count: unmatched.length })}
        </p>
      )}
      {error && (
        <p role="alert" className="px-3 py-2 text-kiwi-danger text-xs">
          {failureText(error)}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-kiwi-hover text-kiwi-muted text-xs">
            <tr>
              <th className={TH}>{t('omr.col.roll')}</th>
              <th className={`${TH} min-w-48`}>{t('omr.col.student')}</th>
              <th className={TH}>{t('omr.col.set')}</th>
              <th className={`${TH} text-right`}>{t('omr.col.score')}</th>
              <th className={`${TH} text-right`}>{t('omr.col.right')}</th>
              <th className={`${TH} text-right`}>{t('omr.col.wrong')}</th>
              <th className={`${TH} text-right`}>{t('omr.col.blank')}</th>
              <th className={`${TH} text-right`}>{t('omr.col.double')}</th>
              <th className={TH}>
                <span className="sr-only">{t('omr.col.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-kiwi-border border-t">
                <td className={TD}>{r.rollNumber}</td>
                <td className="px-3 py-1.5">
                  {r.studentId ? (
                    <span className="font-medium">{r.studentName}</span>
                  ) : (
                    <MatchSelect
                      result={r}
                      students={free}
                      busy={edit.isPending}
                      onMatch={(studentId) => edit.mutate({ resultId: r.id, studentId })}
                    />
                  )}
                </td>
                <td className={TD}>{r.setCode ?? 'A'}</td>
                <td className={`${TD} text-right font-semibold`}>
                  {r.score}
                  <span className="font-normal text-kiwi-muted"> / {r.maxScore}</span>
                </td>
                <td className={`${TD} text-right`}>{r.correct}</td>
                <td className={`${TD} text-right`}>{r.wrong}</td>
                <td className={`${TD} text-right`}>{r.blank}</td>
                <td className={`${TD} text-right`}>{r.multi}</td>
                <td className="px-2 py-1.5 text-right">
                  <button
                    type="button"
                    className="rounded p-1.5 text-kiwi-faint hover:bg-kiwi-hover hover:text-kiwi-danger"
                    aria-label={t('omr.delete', { roll: r.rollNumber })}
                    disabled={del.isPending}
                    onClick={() => del.mutate(r.id)}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function MatchSelect({
  result,
  students,
  busy,
  onMatch,
}: {
  result: PaperResult;
  students: { id: string; name: string; rollNumber: string | null }[];
  busy: boolean;
  onMatch: (studentId: string) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-[11px] text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">
        {t('omr.unmatched')}
      </span>
      <select
        className={`${SELECT} max-w-56`}
        aria-label={t('omr.matchFor', { roll: result.rollNumber })}
        value=""
        disabled={busy}
        onChange={(e) => e.target.value && onMatch(e.target.value)}
      >
        <option value="">{t('omr.matchPick')}</option>
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.rollNumber ? `${s.rollNumber} · ${s.name}` : s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The old app's item analysis: per question, how many got it right and what they picked. */
export function QuestionStats({ data }: { data: PaperResultsResponse }) {
  const total = data.results.length;
  return (
    <Panel title={t('omr.itemAnalysis')}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-kiwi-hover text-kiwi-muted text-xs">
            <tr>
              <th className={TH}>{t('omr.col.question')}</th>
              <th className={TH}>{t('omr.col.key')}</th>
              <th className={`${TH} text-right`}>{t('omr.col.rightPct')}</th>
              {['A', 'B', 'C', 'D'].map((l) => (
                <th key={l} className={`${TH} text-right`}>
                  {l}
                </th>
              ))}
              <th className={`${TH} text-right`}>{t('omr.col.blank')}</th>
              <th className={`${TH} text-right`}>{t('omr.col.double')}</th>
            </tr>
          </thead>
          <tbody>
            {data.stats.map((s) => {
              const p = percent(s.correct, total);
              return (
                <tr key={s.questionId} className="border-kiwi-border border-t">
                  <td className={TD}>{s.number}</td>
                  <td className={TD}>
                    {s.correctIndex === null ? '—' : String.fromCharCode(65 + s.correctIndex)}
                  </td>
                  <td
                    className={`${TD} text-right font-semibold ${p < 40 ? 'text-kiwi-danger' : ''}`}
                  >
                    {p}%
                  </td>
                  {[0, 1, 2, 3].map((i) => (
                    <td
                      key={i}
                      className={`${TD} text-right ${i === s.correctIndex ? 'font-semibold text-brand-600' : 'text-kiwi-muted'}`}
                    >
                      {s.picks[i] ?? 0}
                    </td>
                  ))}
                  <td className={`${TD} text-right text-kiwi-muted`}>{s.blank}</td>
                  <td className={`${TD} text-right text-kiwi-muted`}>{s.multi}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
