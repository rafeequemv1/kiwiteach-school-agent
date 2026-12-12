import type { QuestionTableRow } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { QuietButton } from '../../../ui';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
// The old QDB table: a cell grid, small type, an uppercase header.
const CELL = 'border border-kiwi-border-strong px-2 py-1.5 align-top';
const MISSING = <span className="text-rose-600">—</span>;

const hasFigure = (r: QuestionTableRow) =>
  !!r.question.figureUrl ||
  Object.keys(r.question.stemImageUrls).length > 0 ||
  Object.keys(r.question.optionImageUrls).length > 0;

/** Plain text of a question for a table cell: LaTeX shorthand left as it is, cut short. */
export const excerpt = (text: string, max = 140) =>
  text.length > max ? `${text.slice(0, max)}…` : text;

/** A page of the question table. */
export function TableRows({
  rows,
  offset,
  loading,
  onView,
  onEdit,
}: {
  rows: QuestionTableRow[];
  offset: number;
  loading: boolean;
  onView: (row: QuestionTableRow) => void;
  onEdit: (row: QuestionTableRow) => void;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-kiwi-border border-dashed p-6 text-center text-kiwi-muted text-sm">
        {loading ? t('common.loading') : t('qtable.empty')}
      </p>
    );
  }
  return (
    <div className={`overflow-x-auto bg-kiwi-surface ${loading ? 'opacity-60' : ''}`}>
      <table className="w-full min-w-[56rem] border-collapse text-left text-[11px]">
        <thead className="sticky top-0 z-10 bg-kiwi-surface-muted font-semibold text-[10px] text-kiwi-muted uppercase tracking-widest">
          <tr>
            <th className={CELL}>#</th>
            <th className={CELL}>{t('qtable.col.question')}</th>
            <th className={CELL}>{t('qtable.col.chapter')}</th>
            <th className={CELL}>{t('qtable.col.kind')}</th>
            <th className={CELL}>{t('qtable.col.difficulty')}</th>
            <th className={CELL}>{t('qtable.col.topic')}</th>
            <th className={CELL}>{t('qtable.col.answer')}</th>
            <th className={CELL}>{t('qtable.col.explanation')}</th>
            <th className={CELL}>{t('qtable.col.figure')}</th>
            <th className={CELL}>{t('qtable.col.time')}</th>
            <th className={CELL}>{t('qtable.col.rating')}</th>
            <th className={CELL}>
              <span className="sr-only">{t('qtable.col.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.question.id} className={r.retired ? 'opacity-60' : ''}>
              <td className={`${CELL} text-kiwi-muted`}>{offset + i + 1}</td>
              <td className={`${CELL} max-w-[22rem]`}>
                <button
                  type="button"
                  className="text-left hover:underline"
                  onClick={() => onView(r)}
                >
                  {excerpt(r.question.questionText)}
                </button>
                {r.retired && (
                  <span className="ml-1 rounded bg-kiwi-hover px-1 text-[10px]">
                    {t('qtable.retiredTag')}
                  </span>
                )}
              </td>
              <td className={CELL}>
                {r.orphan ? (
                  <span className="text-amber-700 dark:text-amber-400">
                    {t('qtable.orphan')}
                    {r.storedChapterName && ` (${r.storedChapterName})`}
                  </span>
                ) : (
                  r.chapterName
                )}
              </td>
              <td className={CELL}>{t(`bank.kind.${r.question.kind}`)}</td>
              <td className={CELL}>{r.question.difficulty || MISSING}</td>
              <td className={CELL}>{r.question.topicTag || MISSING}</td>
              <td className={CELL}>
                {r.question.options.length === 0
                  ? '·'
                  : r.question.correctIndex === null
                    ? MISSING
                    : LETTERS[r.question.correctIndex]}
              </td>
              <td className={CELL}>{r.question.explanation?.trim() ? '✓' : MISSING}</td>
              <td className={CELL}>{hasFigure(r) ? '✓' : '·'}</td>
              <td className={CELL}>{r.timeToSolve === null ? MISSING : `${r.timeToSolve}s`}</td>
              <td className={CELL}>
                {r.qualityRating === null ? MISSING : `${r.qualityRating}/5`}
              </td>
              <td className={`${CELL} whitespace-nowrap`}>
                <QuietButton className="px-2 py-0.5 text-xs" onClick={() => onView(r)}>
                  {t('qtable.view')}
                </QuietButton>
                <QuietButton className="px-2 py-0.5 text-xs" onClick={() => onEdit(r)}>
                  {t('own.edit')}
                </QuietButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
