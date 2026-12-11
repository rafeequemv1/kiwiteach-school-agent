import type { StudentReportResponse } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { subjectSnapshots } from './subject-snapshot';

/** All subjects as a table, then each subject's points to discuss (the old report card's layout). */

const H = 'font-semibold text-kiwi-muted text-xs uppercase tracking-wide';
const TH = 'px-3 py-2 font-semibold';
const TD = 'px-3 py-2 text-kiwi-muted';

export function SubjectSections({ attempts }: { attempts: StudentReportResponse['attempts'] }) {
  const rows = subjectSnapshots(attempts);
  if (rows.length === 0) return null;
  return (
    <section className="grid gap-4 break-inside-avoid">
      <h2 className="font-semibold">{t('reports.subjects')}</h2>
      <div className="overflow-x-auto">
        <h3 className={`${H} mb-2`}>{t('card.snapshot')}</h3>
        <table className="w-full min-w-[32rem] overflow-hidden rounded-xl border border-kiwi-border bg-kiwi-surface text-left text-xs">
          <thead>
            <tr className="bg-slate-800 text-[10px] text-white uppercase tracking-wider">
              <th className={TH}>{t('card.subject')}</th>
              <th className={TH}>{t('card.tests')}</th>
              <th className={TH}>{t('card.correctPct')}</th>
              <th className={TH}>{t('card.accuracy')}</th>
              <th className={TH}>{t('card.trend')}</th>
              <th className={TH}>{t('card.impression')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-kiwi-border tabular-nums">
            {rows.map((s) => (
              <tr key={s.subject}>
                <td className="px-3 py-2 font-semibold">{s.subject}</td>
                <td className={TD}>{s.tests}</td>
                <td className={TD}>{s.correctPct}%</td>
                <td className={TD}>{s.accuracyPct}%</td>
                <td className={TD}>{t(`card.trend.${s.trend}`)}</td>
                <td className={TD}>{t(`card.impression.${s.impression}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <h3 className={`${H} mb-2`}>{t('card.discussion')}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((s) => (
            <div
              key={s.subject}
              className="break-inside-avoid rounded-xl border border-kiwi-border bg-kiwi-surface p-4"
            >
              <p className="font-semibold text-sm">{s.subject}</p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-kiwi-muted text-xs leading-relaxed">
                <li>
                  {t('card.point.summary', {
                    correct: s.correct,
                    questions: s.questions,
                    tests: s.tests,
                  })}
                </li>
                <li>{t('card.point.mistakes', { wrong: s.wrong, blank: s.blank })}</li>
                {s.points.map((p) => (
                  <li key={p}>{t(`card.point.${p}`)}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
