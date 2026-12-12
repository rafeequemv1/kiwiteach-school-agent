import { resolveFigureLayout, resolveStemImageSlotsForDisplay } from '@kiwiteach/questions/figures';
import {
  matchingColARowLabel,
  matchingColBRowLabel,
  matchingTableCellHtml,
  resolveMatchingPaperColumns,
} from '@kiwiteach/questions/matching';
import { optionImageUrlsAt } from '@kiwiteach/questions/option-images';
import type { PaperLayout, PrintQuestion } from '@kiwiteach/shared';
import { t } from '../../../i18n';
import { MathText, renderMath } from '../../question-bank/math';

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** "1.", "Q1." or "(1)", as the layout asks. */
export function questionLabel(n: number, numbering: PaperLayout['numbering']): string {
  if (numbering === 'q') return `Q${n}.`;
  if (numbering === 'paren') return `(${n})`;
  return `${n}.`;
}

const plain = (text: string) => text.replace(/\$[^$]*\$/g, 'xxxx').replace(/\\[a-z]+/gi, '');

/** Short options sit four across, medium ones two across, long ones one per line. */
function optionColumns(q: PrintQuestion, columns: number): number {
  const pictures = q.options.some((_, i) => optionImageUrlsAt(q.optionImageUrls, i).length > 0);
  const longest = Math.max(0, ...q.options.map((o) => plain(o).length));
  const narrow = columns === 2;
  if (!pictures && longest <= (narrow ? 6 : 16)) return 4;
  if (longest <= (narrow ? 18 : 38) || pictures) return 2;
  return 1;
}

/** One question as it prints: number, stem, matching columns, figures, options; never the answer. */
export function PaperQuestionView({
  question: q,
  number,
  layout,
}: {
  question: PrintQuestion;
  number: number;
  layout: PaperLayout;
}) {
  const matching =
    q.kind === 'matching'
      ? resolveMatchingPaperColumns({
          text: q.questionText,
          columnA: q.columnA ?? undefined,
          columnB: q.columnB ?? undefined,
        })
      : null;
  const figures = resolveStemImageSlotsForDisplay({
    figure_url: q.figureUrl,
    stem_image_urls: q.stemImageUrls,
  });
  const grid = resolveFigureLayout({ figure_layout: q.figureLayout }) === 'grid_2x2';
  const cols = optionColumns(q, layout.columns);

  return (
    <div className="paper-question relative z-10 mb-[0.9em] grid grid-cols-[auto_minmax(0,1fr)] gap-x-[0.5em]">
      <span className="font-bold tabular-nums">{questionLabel(number, layout.numbering)}</span>
      <div className="grid min-w-0 gap-[0.35em]">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <MathText text={matching?.stemForPaper ?? q.questionText} />
          </div>
          {layout.showMarks && (
            <span className="shrink-0 font-semibold">
              [{t('paper.marks', { n: layout.marksPerQuestion })}]
            </span>
          )}
        </div>
        {matching && (
          <table className="w-full border-collapse text-[0.95em]">
            <thead>
              <tr className="border-black border-b">
                <th className="w-1/2 py-0.5 pr-2 text-left font-bold">{matching.headerLeft}</th>
                <th className="w-1/2 py-0.5 pr-2 text-left font-bold">{matching.headerRight}</th>
              </tr>
            </thead>
            <tbody>
              {matching.colA.map((left, i) => (
                <tr key={i} className="align-top">
                  <td className="py-0.5 pr-2">
                    <Cell
                      html={matchingTableCellHtml(
                        left,
                        matchingColARowLabel(i, matching.colALabelKind),
                        renderMath,
                      )}
                    />
                  </td>
                  <td className="py-0.5 pr-2">
                    <Cell
                      html={matchingTableCellHtml(
                        matching.colB[i] ?? '',
                        matchingColBRowLabel(i, matching.colBLabelKind),
                        renderMath,
                      )}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {figures.length > 0 && (
          <div
            className={`grid justify-items-center gap-2 ${grid || figures.length > 1 ? 'grid-cols-2' : ''}`}
          >
            {figures.map((f) => (
              <img
                key={f.index}
                src={f.src}
                alt={t('bank.figure', { label: f.label })}
                className="paper-figure paper-keep"
              />
            ))}
          </div>
        )}
        {q.options.length > 0 && (
          <ol
            className="grid gap-x-4 gap-y-[0.2em]"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {q.options.map((option, i) => (
              // Options are positional (A, B, C, D).
              <li key={i} className="flex min-w-0 gap-[0.4em]">
                <span>({LETTERS[i] ?? i + 1})</span>
                <span className="grid min-w-0 gap-1">
                  {option && <MathText text={option} />}
                  {optionImageUrlsAt(q.optionImageUrls, i).map((src) => (
                    <img
                      key={src}
                      src={src}
                      alt={LETTERS[i] ?? String(i + 1)}
                      className="paper-option-figure"
                    />
                  ))}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Cell({ html }: { html: string }) {
  // Built only from escaped KaTeX output.
  return <span className="math-content" dangerouslySetInnerHTML={{ __html: html }} />;
}
