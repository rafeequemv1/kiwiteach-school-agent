import { Lock } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import type { B2cMockQuestion } from '../../../services/b2cMockTests';
import { FlagQuestion } from '../../quiz/components/exam/FlagQuestion';
import { LandingCtaButton } from '../LandingCtaButton';
import {
  GUEST_PREVIEW_LIMIT,
  RICH_HTML_CLASS,
  renderMockOption,
  renderMockStem,
} from './mockTestAttemptParts';

/** The current question with its options, the locked-preview notice and prev/next/submit. */
export function MockTestQuestionPanel({
  questions,
  isLoggedIn,
  onSignUpClick,
  onLoginClick,
  current,
  currentLocked,
  index,
  totalQuestions,
  isOptionSelected,
  selectOption,
  goPrev,
  handleSubmit,
  submitting,
  previewExhausted,
  setGateOpen,
  goNext,
}: {
  questions: B2cMockQuestion[];
  isLoggedIn: boolean;
  onSignUpClick: () => void;
  onLoginClick: () => void;
  current: B2cMockQuestion | null;
  currentLocked: boolean;
  index: number;
  totalQuestions: number;
  isOptionSelected: (opt: { key: string; sourceKey?: string }) => boolean;
  selectOption: (displayKey: string) => void;
  goPrev: () => void;
  handleSubmit: () => Promise<void>;
  submitting: boolean;
  previewExhausted: boolean;
  setGateOpen: Dispatch<SetStateAction<boolean>>;
  goNext: () => void;
}) {
  return (
    <>
      {questions.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Questions for this mock are not loaded yet. You can still browse the catalog — we will
            add the paper soon.
          </p>
          {!isLoggedIn ? (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <LandingCtaButton onClick={onSignUpClick}>Sign up for updates</LandingCtaButton>
              <button
                type="button"
                onClick={onLoginClick}
                className="inline-flex h-11 items-center rounded-full border border-border px-5 text-sm font-medium"
              >
                Sign in
              </button>
            </div>
          ) : null}
        </div>
      ) : current ? (
        <div className="mt-5 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5 md:mt-6 md:p-7">
          {currentLocked ? (
            <div className="py-6 text-center">
              <Lock className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <h2 className="mt-3 font-heading text-lg font-semibold">
                Question {index + 1} is locked
              </h2>
              {/* biome-ignore format: these line breaks decide where React splits the text nodes; keep them as in the original page */}
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                Guests can try the first {GUEST_PREVIEW_LIMIT} questions. Sign up free to unlock
                all {totalQuestions} and save your score.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <LandingCtaButton onClick={onSignUpClick}>Sign up free</LandingCtaButton>
                <button
                  type="button"
                  onClick={onLoginClick}
                  className="inline-flex h-11 items-center rounded-full border border-border px-5 text-sm font-medium"
                >
                  Sign in
                </button>
              </div>
            </div>
          ) : (
            <>
              {(current.class_name || current.subject_name || current.chapter_name) && (
                <p className="mb-3 text-xs font-medium text-emerald-800">
                  {[current.class_name, current.subject_name, current.chapter_name]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Question {index + 1}
                </p>
                <FlagQuestion key={current.id} questionId={current.id} />
              </div>
              <div
                className={RICH_HTML_CLASS}
                dangerouslySetInnerHTML={{
                  __html: renderMockStem(current.stem_html),
                }}
              />
              <div className="mt-5 grid gap-2">
                {current.options.map((opt) => {
                  const selected = isOptionSelected(opt);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => selectOption(opt.key)}
                      className={`rounded-xl border px-3 py-3 text-left text-sm transition sm:px-4 ${
                        selected
                          ? 'border-primary bg-primary/10 text-foreground'
                          : 'border-border bg-background hover:border-primary/40'
                      }`}
                    >
                      <span className="mr-2 font-semibold">{opt.key}.</span>
                      <span
                        className="math-content inline [&_.katex]:text-[1.05em]"
                        dangerouslySetInnerHTML={{ __html: renderMockOption(opt.html || '') }}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={index === 0}
                  className="min-h-11 rounded-full border border-border px-4 py-2 text-sm font-medium disabled:opacity-40"
                >
                  Previous
                </button>
                <div className="flex flex-wrap gap-2">
                  {isLoggedIn && index === questions.length - 1 ? (
                    <LandingCtaButton onClick={handleSubmit} disabled={submitting}>
                      {submitting ? 'Submitting…' : 'Submit test'}
                    </LandingCtaButton>
                  ) : (
                    <LandingCtaButton
                      onClick={() => {
                        if (previewExhausted && !isLoggedIn) setGateOpen(true);
                        else goNext();
                      }}
                    >
                      {!isLoggedIn && index >= GUEST_PREVIEW_LIMIT - 1
                        ? 'Continue (sign up)'
                        : 'Next'}
                    </LandingCtaButton>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
    </>
  );
}
