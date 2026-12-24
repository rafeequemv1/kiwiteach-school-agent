import {
  figureGridClassName,
  resolveFigureGridKind,
  resolveFigureLayout,
} from '@kiwiteach/questions/figures';
import { hasOptionImageUrls, optionImageUrlsAt } from '@kiwiteach/questions/option-images';
import { Check as CheckIcon, X as XIcon } from 'lucide-react';
import { renderWithSmiles } from '../../../../utils/smilesRenderer';
import type { Question } from '../../types';
import { EnlargeButton, OptionPicture } from '../FigureViewer';
import { alpha } from './examSessionUtils';
import { textRenderer } from './examText';

/** How an option looks: while attending (chosen or not) or, in review, right and wrong. */
function optionTone(review: boolean, isSelected: boolean, isCorrect: boolean) {
  if (review) {
    if (isCorrect)
      return {
        row: 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500',
        badge: 'border-emerald-600 bg-emerald-600 text-white',
      };
    if (isSelected)
      return {
        row: 'border-rose-400 bg-rose-50 ring-1 ring-rose-400',
        badge: 'border-rose-500 bg-rose-500 text-white',
      };
    return { row: 'border-zinc-200 bg-white opacity-80', badge: 'border-zinc-300 text-zinc-500' };
  }
  if (isSelected)
    return {
      row: 'border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900',
      badge: 'border-zinc-900 bg-zinc-900 text-white',
    };
  return {
    row: 'border-zinc-200 bg-white hover:border-zinc-400 hover:bg-zinc-50/60',
    badge: 'border-zinc-300 text-zinc-600 group-hover:border-zinc-500',
  };
}

/** The options: one to choose, or several (square badges) when the question allows more than one. */
export function ExamOptions({
  question,
  index,
  chosen,
  embedded,
  review,
  onSelect,
}: {
  question: Question;
  index: number;
  chosen: readonly number[];
  embedded: boolean;
  review: boolean;
  onSelect: (option: number) => void;
}) {
  const parseQ = textRenderer(question);
  const several = question.scoring?.kind === 'multi';
  // A key can accept more than one set of options: show the first, and the student's when it is one.
  const keys = question.scoring?.keys;
  const correct = keys
    ? several
      ? (keys.find((k) => k.length === chosen.length && k.every((x) => chosen.includes(x))) ??
        keys[0] ??
        [])
      : keys.flat()
    : question.correctIndex >= 0
      ? [question.correctIndex]
      : [];
  const optionGridClass = hasOptionImageUrls(question.optionImageUrls || question.option_image_urls)
    ? figureGridClassName(
        resolveFigureGridKind(question.options?.length || 4, resolveFigureLayout(question)),
      )
    : // One choice a row on every screen, so A–D are always in the same place.
      'grid grid-cols-1 gap-2';
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: both roles take a label
    <div
      className={`mt-3 ${optionGridClass}`}
      role={several ? 'group' : 'radiogroup'}
      aria-label={`Options for question ${index + 1}`}
    >
      {question.options.map((opt, idx) => {
        const isSelected = chosen.includes(idx);
        const isCorrect = review && correct.includes(idx);
        const tone = optionTone(review, isSelected, isCorrect);
        const optionImgs = optionImageUrlsAt(
          question.optionImageUrls || question.option_image_urls,
          idx,
        );
        return (
          <label
            key={idx}
            // Named, or the label would press its first control: the enlarge button.
            htmlFor={`q-${index}-option-${idx}`}
            className={`group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors sm:px-4 ${
              review ? 'cursor-default' : 'cursor-pointer'
            } ${tone.row}`}
          >
            <span
              className={`flex size-8 shrink-0 items-center justify-center border text-sm font-semibold ${
                several ? 'rounded-lg' : 'rounded-full'
              } ${tone.badge}`}
            >
              {alpha(idx)}
            </span>
            {optionImgs[0] ? (
              <EnlargeButton src={optionImgs[0]} alt={`Option ${alpha(idx)}`} />
            ) : null}
            <input
              id={`q-${index}-option-${idx}`}
              type={several ? 'checkbox' : 'radio'}
              name={`q-${index}`}
              checked={isSelected}
              disabled={review}
              onChange={() => onSelect(idx)}
              className="sr-only"
            />
            <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden py-0.5 text-[15px] leading-6 text-zinc-800">
              {opt?.trim() ? renderWithSmiles(parseQ(opt), embedded ? 72 : 100) : null}
              {optionImgs.map((optionImg) => (
                <OptionPicture
                  key={optionImg}
                  src={optionImg}
                  alt={`Option ${alpha(idx)}`}
                  className="mt-2 max-h-48 w-full rounded-lg bg-white object-contain p-1"
                  tapOpens={review}
                />
              ))}
            </div>
            {review && several && isCorrect && (
              <span
                className={`shrink-0 text-xs font-medium ${
                  isSelected ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {isSelected ? 'You chose this' : chosen.length > 0 ? 'You missed this' : 'Correct'}
              </span>
            )}
            {review && isCorrect && (
              <CheckIcon
                size={18}
                className="shrink-0 text-emerald-600"
                aria-label="Correct answer"
              />
            )}
            {review && isSelected && !isCorrect && (
              <XIcon size={18} className="shrink-0 text-rose-500" aria-label="Your answer" />
            )}
            {!review && isSelected && (
              <CheckIcon size={18} className="shrink-0 text-zinc-900" aria-hidden />
            )}
          </label>
        );
      })}
    </div>
  );
}
