import type { BankQuestion, MatchTable } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { ZoomableFigure } from './figure-viewer';
import { MathText } from './math';

/** Columns of short cells ("(1) $CV^2$") stay on one line; a formula counts as a few letters. */
export function shortColumns(table: MatchTable): boolean[] {
  const length = (cell: string) => cell.replace(/\$[^$]*\$/g, 'xxxxxxxx').length;
  return table.head.map((_, i) => table.rows.every((r) => length(r[i] ?? '') <= 24));
}

/** A table printed in the question (lists to match, data) and the words under it. */
export function QuestionTable({ table }: { table: MatchTable }) {
  const short = shortColumns(table);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[20rem] border-collapse text-sm">
          <thead>
            <tr className="border-kiwi-border border-b text-left">
              {table.head.map((h, i) => (
                <th key={i} className="py-1 pr-3 font-semibold">
                  <MathText text={h} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r} className="border-kiwi-border border-b last:border-0 align-top">
                {row.map((cell, i) => (
                  <td key={i} className={`py-1 pr-3 ${short[i] ? 'whitespace-nowrap' : ''}`}>
                    {cell && <MathText text={cell} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.after && (
        <div className="overflow-x-auto overflow-y-hidden py-0.5 text-[15px] leading-relaxed">
          <MathText text={table.after} />
        </div>
      )}
    </>
  );
}

/** An explanation with its diagram and the diagram's note under it. */
export function ExplanationBody({
  question,
}: {
  question: Pick<BankQuestion, 'explanation' | 'explanationFigure'>;
}) {
  const figure = question.explanationFigure;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-xl bg-kiwi-hover px-3 py-2 text-sm leading-relaxed">
      {question.explanation && <MathText text={question.explanation} />}
      {figure && (
        <figure className="grid justify-items-center gap-1">
          <ZoomableFigure
            src={figure.url}
            alt={t('bank.explanationFigure')}
            imageClassName="max-h-72 w-auto max-w-full rounded-lg border border-kiwi-border bg-white object-contain"
          />
          {figure.note && (
            <figcaption className="text-center text-kiwi-muted text-xs">
              <MathText text={figure.note} />
            </figcaption>
          )}
        </figure>
      )}
    </div>
  );
}
