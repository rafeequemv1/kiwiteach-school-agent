import {
  DIFFICULTIES,
  REVIEW_FLAGS,
  REVIEW_NOTE_CHIPS,
  type ReviewFlag,
  type ReviewMark,
} from '@kiwiteach/shared';
import { Star } from 'lucide-react';
import { t } from '../../i18n';

export interface ReviewDraft {
  flags: Record<ReviewFlag, boolean>;
  chips: string[];
  notes: string;
  rating: number | null;
  difficulty: (typeof DIFFICULTIES)[number] | null;
}

export const emptyDraft = (): ReviewDraft => ({
  flags: Object.fromEntries(REVIEW_FLAGS.map((f) => [f, false])) as Record<ReviewFlag, boolean>,
  chips: [],
  notes: '',
  rating: null,
  difficulty: null,
});

const CHIPS: readonly string[] = REVIEW_NOTE_CHIPS;

/** Notes are stored as the old app stored them: quick-note tags, then free text, comma-separated. */
export function notesOf(draft: ReviewDraft): string {
  return [...draft.chips, draft.notes.trim()].filter(Boolean).join(', ');
}

export function draftOf(mark: ReviewMark): ReviewDraft {
  const parts = mark.notes
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    flags: { ...mark.flags },
    chips: parts.filter((p) => CHIPS.includes(p)),
    notes: parts.filter((p) => !CHIPS.includes(p)).join(', '),
    rating: mark.qualityRating,
    difficulty: (DIFFICULTIES as readonly string[]).includes(mark.difficulty ?? '')
      ? (mark.difficulty as ReviewDraft['difficulty'])
      : null,
  };
}

const chip = (on: boolean, tone: 'issue' | 'note') =>
  `rounded-full border px-3 py-1 text-[13px] ${
    on
      ? tone === 'issue'
        ? 'border-rose-400 bg-rose-500/10 text-rose-700 dark:text-rose-300'
        : 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-500'
      : 'border-kiwi-border text-kiwi-text-2 hover:bg-kiwi-hover'
  }`;

/** The old review form: problems, quick notes, notes, a 1-5 rating and a difficulty. */
export function ReviewFields({
  draft,
  onChange,
  hasFigure,
}: {
  draft: ReviewDraft;
  onChange: (draft: ReviewDraft) => void;
  hasFigure: boolean;
}) {
  const set = (patch: Partial<ReviewDraft>) => onChange({ ...draft, ...patch });
  return (
    <div className="grid gap-4">
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium text-kiwi-muted text-xs">{t('review.flags')}</legend>
        <div className="flex flex-wrap gap-2">
          {REVIEW_FLAGS.filter((f) => f !== 'figureIssue' || hasFigure).map((flag) => (
            <button
              key={flag}
              type="button"
              aria-pressed={draft.flags[flag]}
              className={chip(draft.flags[flag], 'issue')}
              onClick={() => set({ flags: { ...draft.flags, [flag]: !draft.flags[flag] } })}
            >
              {t(`review.flag.${flag}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium text-kiwi-muted text-xs">
          {t('review.quickNotes')}
        </legend>
        <div className="flex flex-wrap gap-2">
          {REVIEW_NOTE_CHIPS.map((note) => {
            const on = draft.chips.includes(note);
            return (
              <button
                key={note}
                type="button"
                aria-pressed={on}
                className={chip(on, 'note')}
                onClick={() =>
                  set({
                    chips: on ? draft.chips.filter((c) => c !== note) : [...draft.chips, note],
                  })
                }
              >
                {note}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="grid gap-1 font-medium text-kiwi-muted text-xs">
        {t('review.notes')}
        <textarea
          value={draft.notes}
          maxLength={1500}
          rows={2}
          onChange={(e) => set({ notes: e.target.value })}
          className="rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2 font-normal text-kiwi-text text-sm"
        />
      </label>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">{t('review.rating')}</legend>
          <span aria-hidden="true" className="font-medium text-kiwi-muted text-xs">
            {t('review.rating')}
          </span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={draft.rating === n}
              aria-label={t('review.stars', { n })}
              onClick={() => set({ rating: n })}
              className="rounded p-0.5 hover:bg-kiwi-hover"
            >
              <Star
                aria-hidden="true"
                className={`size-5 ${
                  draft.rating !== null && n <= draft.rating
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-kiwi-muted'
                }`}
              />
            </button>
          ))}
        </fieldset>
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">{t('review.difficulty')}</legend>
          <span aria-hidden="true" className="font-medium text-kiwi-muted text-xs">
            {t('review.difficulty')}
          </span>
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={draft.difficulty === d}
              onClick={() => set({ difficulty: d })}
              className={`rounded-lg border px-3 py-1 text-[13px] ${
                draft.difficulty === d
                  ? 'border-amber-500 bg-amber-500 text-white'
                  : 'border-kiwi-border hover:bg-kiwi-hover'
              }`}
            >
              {d}
            </button>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
