import { resolveFigureLayout, resolveStemImageSlotsForDisplay } from '@kiwiteach/questions/figures';
import {
  matchingColARowLabel,
  matchingColBRowLabel,
  matchingTableCellHtml,
  resolveMatchingPaperColumns,
} from '@kiwiteach/questions/matching';
import type { AnswerValue, BankQuestion } from '@kiwiteach/shared';
import { type ReactNode, useState } from 'react';
import { t } from '../../i18n';
import { ZoomableFigure } from './figure-viewer';
import { FlagQuestion } from './flag-question';
import { MathText, renderMath } from './math';
import { NumberAnswer } from './number-answer';
import { ExplanationBody, QuestionTable } from './question-extras';
import { QuestionOptions } from './question-options';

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
  onAnswer,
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
  /** What a student chose or typed (marked wrong in red when answers are shown). */
  selected?: AnswerValue | null;
  /** Makes the options a choice the student can change (an online test). */
  onSelect?: (index: number) => void;
  /** The same for the kinds answered with several options or a typed number. */
  onAnswer?: (value: AnswerValue | null) => void;
  /** Offer to flag a problem with the question. */
  flaggable?: boolean;
}) {
  const [explain, setExplain] = useState(false);
  const matching =
    question.kind === 'matching' && !question.matchTable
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

      <div className="overflow-x-auto overflow-y-hidden py-0.5 text-[15px] leading-relaxed">
        <MathText text={matching?.stemForPaper ?? question.questionText} />
      </div>

      {question.matchTable && <QuestionTable table={question.matchTable} />}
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

      {question.kind === 'numeric' ? (
        <NumberAnswer question={question} value={selected} answers={answers} onAnswer={onAnswer} />
      ) : (
        question.options.length > 0 && (
          <QuestionOptions
            question={question}
            selected={selected}
            answers={answers}
            onSelect={onSelect}
            onAnswer={onAnswer}
          />
        )
      )}

      {answers && (question.explanation || question.explanationFigure) && (
        <div className="grid gap-2">
          <button
            type="button"
            aria-expanded={explain}
            onClick={() => setExplain((v) => !v)}
            className="justify-self-start rounded-lg text-brand-600 text-sm hover:underline dark:text-brand-500"
          >
            {t(explain ? 'bank.hideExplanation' : 'bank.showExplanation')}
          </button>
          {explain && <ExplanationBody question={question} />}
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
