import type { FigureSlot } from '@kiwiteach/questions/figures';
import { renderWithSmiles } from '../../../../utils/smilesRenderer';
import type { Question } from '../../types';
import { ZoomableFigure } from '../FigureViewer';

type Parse = (text: string) => string;
const MARK = '[[fig]]';

/**
 * A stem with "[[fig]]" where its figures stand in the paper, cut at those
 * places. Figures without a place are left for the figure block under the text.
 */
export function splitAtFigures(text: string, slots: readonly FigureSlot[]) {
  const pieces = text.split(MARK);
  const parts = pieces.map((piece, i) => ({
    text: piece.trim(),
    figure: i < pieces.length - 1 ? (slots[i] ?? null) : null,
  }));
  return { parts, rest: slots.slice(pieces.length - 1) };
}

/** A table printed in the paper (lists to match, data), with any number of columns, and the words under it. */
export function ExamTable({
  table,
  parse,
}: {
  table: NonNullable<Question['table']>;
  parse: Parse;
}) {
  return (
    <>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[280px] border-collapse text-sm text-zinc-800">
          <thead>
            <tr className="border-b border-zinc-300">
              {table.head.map((h, i) => (
                <th key={i} className="py-1.5 pr-4 text-left text-xs font-semibold text-zinc-500">
                  {renderWithSmiles(parse(h), 90)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r} className="border-b border-zinc-100 last:border-zinc-300">
                {row.map((cell, i) => (
                  <td key={i} className="min-w-36 py-2 pr-4 align-top">
                    {cell ? renderWithSmiles(parse(cell), 90) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.after ? (
        <div className="mt-4 text-[15px] leading-7 text-zinc-900 wrap-anywhere sm:text-base">
          {renderWithSmiles(parse(table.after), 100)}
        </div>
      ) : null}
    </>
  );
}

/** An explanation, with its diagram after the first paragraph (the key idea). */
export function ExplanationBody({
  text,
  figure,
  parse,
}: {
  text: string;
  parse: Parse;
  figure?: Question['explanationFigure'];
}) {
  if (!figure) return <>{renderWithSmiles(parse(text), 120)}</>;
  const at = text.indexOf('\n\n');
  const first = at < 0 ? text : text.slice(0, at);
  const rest = at < 0 ? '' : text.slice(at + 2);
  return (
    <>
      {renderWithSmiles(parse(first), 120)}
      <figure className="my-4">
        <ZoomableFigure
          src={figure.url}
          alt="Diagram for the explanation"
          className="mx-auto block max-w-full"
          imageClassName="max-h-96 max-w-full bg-white object-contain"
        />
        {figure.note ? (
          <figcaption className="mt-1.5 text-center text-xs text-zinc-500">
            {renderWithSmiles(parse(figure.note), 90)}
          </figcaption>
        ) : null}
      </figure>
      {rest ? renderWithSmiles(parse(rest), 120) : null}
    </>
  );
}
