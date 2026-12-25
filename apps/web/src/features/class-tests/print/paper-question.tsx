import { resolveFigureLayout, resolveStemImageSlotsForDisplay } from '@kiwiteach/questions/figures';
import {
  matchingColARowLabel,
  matchingColBRowLabel,
  matchingTableCellHtml,
  resolveMatchingPaperColumns,
} from '@kiwiteach/questions/matching';
import { optionImageUrlsAt } from '@kiwiteach/questions/option-images';
import type { MatchTable, PaperLayout, PrintQuestion, PrintQuestionMeta } from '@kiwiteach/shared';
import type { ReactNode } from 'react';
import { t } from '../../../i18n';
import { MathText, renderMath } from '../../question-bank/math';
import { shortColumns } from '../../question-bank/question-extras';

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** "1.", "Q1." or "(1)", as the layout asks. */
export function questionLabel(n: number, numbering: PaperLayout['numbering']): string {
  if (numbering === 'q') return `Q${n}.`;
  if (numbering === 'paren') return `(${n})`;
  return `${n}.`;
}

const plain = (text: string) => text.replace(/\$[^$]*\$/g, 'xxxx').replace(/\\[a-z]+/gi, '');

/** The old paper's limits for a 2 x 2 option grid in a two-column paper (paperLayoutMeasure.ts). */
const COMPACT_OPTION_LEN = 42;
const COMPACT_OPTIONS_TOTAL = 200;
const MATH_MARKUP = /\$|\\mathrm\{|\\ce\{|\\frac|\\dfrac/;

/**
 * How many options sit side by side. A two-column paper follows the old
 * paper: four short options (or picture options) in a 2 x 2 grid, anything
 * longer or with maths one per line. A one-column paper has room for four
 * short options across, medium ones two across.
 */
export function optionColumns(q: PrintQuestion, columns: number): number {
  const pictures = q.options.some((_, i) => optionImageUrlsAt(q.optionImageUrls, i).length > 0);
  const layout = resolveFigureLayout({ figure_layout: q.figureLayout });
  if (columns === 2) {
    if (layout === 'column' || q.options.length !== 4) return 1;
    if (layout === 'grid_2x2' || pictures) return 2;
    let total = 0;
    for (const o of q.options) {
      const text = plain(o).trim();
      if (!text || MATH_MARKUP.test(o) || text.length > COMPACT_OPTION_LEN) return 1;
      total += text.length;
    }
    return total <= COMPACT_OPTIONS_TOTAL ? 2 : 1;
  }
  const longest = Math.max(0, ...q.options.map((o) => plain(o).length));
  if (!pictures && longest <= 16) return 4;
  if (longest <= 38 || pictures) return 2;
  return 1;
}

/** A figure the teacher made smaller or larger (paper.css). */
const FIGURE_SIZE = {
  small: 'paper-figure-small',
  medium: '',
  large: 'paper-figure-large',
} as const;

/** A written (short or long answer) question: its own marks and ruled lines for the answer. */
export interface WrittenMarks {
  marks: number | null;
  lines: number;
}

/** One question as it prints: number, stem, matching columns, figures, options; never the answer. */
export function PaperQuestionView({
  question: q,
  number,
  layout,
  meta,
  written,
  text,
}: {
  question: PrintQuestion;
  number: number;
  layout: PaperLayout;
  meta?: PrintQuestionMeta | undefined;
  written?: WrittenMarks | undefined;
  /** Draws the stem; the bank's maths renderer when left out. */
  text?: ((text: string) => ReactNode) | undefined;
}) {
  const matching =
    q.kind === 'matching' && !q.matchTable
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
            {text ? (
              text(q.questionText)
            ) : (
              <MathText text={matching?.stemForPaper ?? q.questionText} />
            )}
          </div>
          {written
            ? written.marks !== null && (
                <span className="shrink-0 font-semibold tabular-nums">[{written.marks}]</span>
              )
            : layout.showMarks && (
                <span className="shrink-0 font-semibold">
                  [{t('paper.marks', { n: layout.marksPerQuestion })}]
                </span>
              )}
        </div>
        {q.matchTable && <PrintedTable table={q.matchTable} />}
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
                className={`paper-figure paper-keep ${FIGURE_SIZE[layout.figureSizes[q.id] ?? 'medium']}`}
              />
            ))}
          </div>
        )}
        {q.kind === 'multi' && <p className="text-[0.9em] italic">{t('paper.severalHint')}</p>}
        {q.options.length > 0 && layout.showChoices && (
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
        {layout.sourceFigure && meta?.sourceFigureUrl && (
          <img
            src={meta.sourceFigureUrl}
            alt={t('paper.sourceFigure')}
            className="paper-figure paper-keep justify-self-center"
          />
        )}
        {q.kind === 'numeric' && !written && (
          <p className="flex items-end gap-[0.5em] pt-[0.3em]">
            <span className="font-semibold">{t('paper.answerLine')}</span>
            <span aria-hidden="true" className="h-[1.5em] w-[38mm] border-black border-b-[0.5pt]" />
          </p>
        )}
        {(q.kind !== 'numeric' || written) &&
          q.options.length === 0 &&
          (written?.lines ?? layout.answerLines) > 0 && (
            <div aria-hidden="true" className="grid gap-[0.2em] pt-[0.3em]">
              {Array.from({ length: written?.lines ?? layout.answerLines }, (_, i) => (
                <span key={i} className="h-[1.5em] border-black border-b-[0.5pt]" />
              ))}
            </div>
          )}
        <QuestionDetails question={q} layout={layout} meta={meta} />
      </div>
    </div>
  );
}

/** Topic, chapter, difficulty, time and rating under a question, as the layout asks. */
function QuestionDetails({
  question: q,
  layout,
  meta,
}: {
  question: PrintQuestion;
  layout: PaperLayout;
  meta?: PrintQuestionMeta | undefined;
}) {
  const parts = [
    layout.showChapter && q.chapterName
      ? t('paper.detail.chapter', { value: q.chapterName })
      : null,
    layout.showTopic && q.topicTag ? t('paper.detail.topic', { value: q.topicTag }) : null,
    layout.showDifficulty && q.difficulty
      ? t('paper.detail.difficulty', { value: q.difficulty })
      : null,
    layout.showTime && meta?.timeToSolve
      ? t('paper.detail.time', { value: Math.max(1, Math.round(meta.timeToSolve / 60)) })
      : null,
    layout.showRating && meta?.qualityRating
      ? t('paper.detail.rating', { value: meta.qualityRating })
      : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return <p className="text-[0.8em] italic opacity-80">{parts.join(' · ')}</p>;
}

/** A table printed in the question, and the words under it. */
function PrintedTable({ table }: { table: MatchTable }) {
  const short = shortColumns(table);
  return (
    <>
      <table className="w-full border-collapse text-[0.95em]">
        <thead>
          <tr className="border-black border-b">
            {table.head.map((h, i) => (
              <th key={i} className="py-0.5 pr-2 text-left font-bold">
                <MathText text={h} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r} className="align-top">
              {row.map((cell, i) => (
                <td key={i} className={`py-0.5 pr-2 ${short[i] ? 'whitespace-nowrap' : ''}`}>
                  {cell && <MathText text={cell} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table.after && <MathText text={table.after} />}
    </>
  );
}

function Cell({ html }: { html: string }) {
  // Built only from escaped KaTeX output.
  return <span className="math-content" dangerouslySetInnerHTML={{ __html: html }} />;
}
