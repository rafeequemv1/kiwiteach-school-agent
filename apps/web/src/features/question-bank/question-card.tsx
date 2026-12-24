import { resolveFigureLayout, resolveStemImageSlotsForDisplay } from '@kiwiteach/questions/figures';
import {
  matchingColARowLabel,
  matchingColBRowLabel,
  matchingTableCellHtml,
  resolveMatchingPaperColumns,
} from '@kiwiteach/questions/matching';
import { optionImageUrlsAt } from '@kiwiteach/questions/option-images';
import type { BankQuestion } from '@kiwiteach/shared';
import { type ReactNode, useState } from 'react';
import { t } from '../../i18n';
import { EnlargeButton, OptionPicture, ZoomableFigure } from './figure-viewer';
import { FlagQuestion } from './flag-question';
import { MathText, renderMath } from './math';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const PILL = 'rounded-full border border-kiwi-border px-2 py-0.5 text-[11px] text-kiwi-muted';

/** One question as the old reviewer preview showed it: stem, figures, options, answer. */
export function QuestionCard({
  question,
  number,
  answers = true,
  tags = true,
  footer,
  selected,
  onSelect,
  flaggable = false,
}: {
  question: BankQuestion;
  number: number;
  /** Mark the correct option and offer the explanation (off for a question paper). */
  answers?: boolean;
  /** Show kind, difficulty and topic (off on a printed paper). */
  tags?: boolean;
  /** Actions under the question. */
  footer?: ReactNode;
  /** The option a student chose (marked wrong in red when answers are shown). */
  selected?: number | null;
  /** Makes the options a choice the student can change (an online test). */
  onSelect?: (index: number) => void;
  /** Offer to flag a problem with the question. */
  flaggable?: boolean;
}) {
  const [explain, setExplain] = useState(false);
  const matching =
    question.kind === 'matching'
      ? resolveMatchingPaperColumns({
          text: question.questionText,
          columnA: question.columnA ?? undefined,
          columnB: question.columnB ?? undefined,
        })
      : null;
  const figures = resolveStemImageSlotsForDisplay({
    figure_url: question.figureUrl,
    stem_image_urls: question.stemImageUrls,
  });
  const grid = resolveFigureLayout({ figure_layout: question.figureLayout }) === 'grid_2x2';

  return (
    <article
      aria-label={t('bank.questionNumber', { n: number })}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5"
    >
      <header className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-kiwi-muted text-xs">{number}.</span>
        {tags && <span className={PILL}>{t(`bank.kind.${question.kind}`)}</span>}
        {tags && question.difficulty && <span className={PILL}>{question.difficulty}</span>}
        {tags && question.oldSyllabus && (
          <span className={`${PILL} border-amber-300 text-amber-700 dark:text-amber-300`}>
            {t('bank.oldSyllabus')}
          </span>
        )}
        {tags && question.topicTag && (
          <span className={`${PILL} truncate`}>{question.topicTag}</span>
        )}
        {flaggable && <FlagQuestion questionId={question.id} />}
      </header>

      <div className="overflow-x-auto text-[15px] leading-relaxed">
        <MathText text={matching?.stemForPaper ?? question.questionText} />
      </div>

      {matching && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[20rem] border-collapse text-sm">
            <thead>
              <tr className="border-kiwi-border border-b text-left">
                <th className="w-1/2 py-1 pr-3 font-semibold">{matching.headerLeft}</th>
                <th className="w-1/2 py-1 pr-3 font-semibold">{matching.headerRight}</th>
              </tr>
            </thead>
            <tbody>
              {matching.colA.map((left, i) => (
                <tr key={i} className="border-kiwi-border border-b last:border-0 align-top">
                  <td className="py-1 pr-3">
                    <MatchCell
                      html={matchingTableCellHtml(
                        left,
                        matchingColARowLabel(i, matching.colALabelKind),
                        renderMath,
                      )}
                    />
                  </td>
                  <td className="py-1 pr-3">
                    <MatchCell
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
        </div>
      )}

      {figures.length > 0 && (
        <div className={`grid gap-2 ${grid || figures.length > 1 ? 'grid-cols-2' : ''}`}>
          {figures.map((f) => (
            <ZoomableFigure
              key={f.index}
              src={f.src}
              alt={t('bank.figure', { label: f.label })}
              className="justify-self-start"
              imageClassName="max-h-72 w-auto max-w-full rounded-lg border border-kiwi-border bg-white object-contain"
            />
          ))}
        </div>
      )}

      {question.options.length > 0 && (
        <ol
          className="grid gap-1.5 sm:grid-cols-2"
          role={onSelect ? 'radiogroup' : undefined}
          aria-label={onSelect ? t('take.yourAnswer') : undefined}
        >
          {question.options.map((option, i) => {
            const correct = answers && i === question.correctIndex;
            const chosen = selected === i;
            const wrong = answers && chosen && !correct;
            const images = optionImageUrlsAt(question.optionImageUrls, i);
            const tone = correct
              ? 'border-emerald-500/60 bg-emerald-500/10'
              : wrong
                ? 'border-kiwi-danger/60 bg-kiwi-danger/10'
                : chosen
                  ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500'
                  : 'border-kiwi-border';
            const body = (
              <>
                <span className="flex shrink-0 flex-col items-center gap-2">
                  <span className="font-semibold text-kiwi-muted">{LETTERS[i] ?? i + 1}</span>
                  {images[0] && (
                    <EnlargeButton
                      src={images[0]}
                      alt={t('bank.figure', { label: LETTERS[i] ?? `${i + 1}` })}
                    />
                  )}
                </span>
                <span className="grid min-w-0 gap-1">
                  {option && <MathText text={option} />}
                  {images.map((src) => (
                    <OptionPicture
                      key={src}
                      src={src}
                      alt={t('bank.figure', { label: LETTERS[i] ?? `${i + 1}` })}
                      tapOpens={!onSelect}
                      className="max-h-40 w-auto max-w-full rounded bg-white object-contain"
                    />
                  ))}
                </span>
                {correct && <span className="sr-only">{t('bank.answer')}</span>}
                {chosen && !onSelect && <span className="sr-only">{t('take.yourAnswer')}</span>}
              </>
            );
            return (
              // Options are positional (A, B, C, D).
              <li key={i} className="grid">
                {onSelect ? (
                  <label
                    className={`flex min-h-11 cursor-pointer gap-2 rounded-xl border px-3 py-2 text-sm focus-within:outline-2 focus-within:outline-brand-500 hover:bg-kiwi-hover ${tone}`}
                  >
                    <input
                      type="radio"
                      name={`answer-${question.id}`}
                      className="sr-only"
                      checked={chosen}
                      onChange={() => onSelect(i)}
                    />
                    {body}
                  </label>
                ) : (
                  <div className={`flex gap-2 rounded-xl border px-3 py-2 text-sm ${tone}`}>
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {answers && question.explanation && (
        <div className="grid gap-2">
          <button
            type="button"
            aria-expanded={explain}
            onClick={() => setExplain((v) => !v)}
            className="justify-self-start rounded-lg text-brand-600 text-sm hover:underline dark:text-brand-500"
          >
            {t(explain ? 'bank.hideExplanation' : 'bank.showExplanation')}
          </button>
          {explain && (
            <div className="rounded-xl bg-kiwi-hover px-3 py-2 text-sm leading-relaxed">
              <MathText text={question.explanation} />
            </div>
          )}
        </div>
      )}
      {footer}
    </article>
  );
}

function MatchCell({ html }: { html: string }) {
  // Built only from escaped KaTeX output.
  return <span className="math-content" dangerouslySetInnerHTML={{ __html: html }} />;
}
