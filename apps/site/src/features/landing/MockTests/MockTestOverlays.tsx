import { X } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import type { B2cMockQuestion } from '../../../services/b2cMockTests';
import { LandingCtaButton } from '../LandingCtaButton';
import { GUEST_PREVIEW_LIMIT, QuestionNavGrid } from './mockTestAttemptParts';

/** Small screens: the question palette as a bottom sheet. */
export function MockTestPaletteSheet({
  paletteOpen,
  questions,
  setPaletteOpen,
  answeredCount,
  index,
  answers,
  isLoggedIn,
  jumpTo,
}: {
  paletteOpen: boolean;
  questions: B2cMockQuestion[];
  setPaletteOpen: Dispatch<SetStateAction<boolean>>;
  answeredCount: number;
  index: number;
  answers: Record<string, string>;
  isLoggedIn: boolean;
  jumpTo: (i: number) => void;
}) {
  return (
    <>
      {paletteOpen && questions.length > 0 ? (
        <div className="fixed inset-0 z-70 flex items-end bg-zinc-950/45 md:hidden">
          <button
            type="button"
            className="absolute inset-0"
            aria-label="Close question grid"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="relative max-h-[75vh] w-full overflow-y-auto rounded-t-2xl border border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="font-heading text-base font-semibold">Jump to question</p>
                <p className="text-xs text-muted-foreground">
                  Answered {answeredCount} · Q{index + 1} of {questions.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="mb-3 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-primary" /> Current
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-emerald-200" /> Answered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-muted" /> Open
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-zinc-300" /> Locked
              </span>
            </div>
            <QuestionNavGrid
              questions={questions}
              index={index}
              answers={answers}
              isLoggedIn={isLoggedIn}
              onJump={jumpTo}
              compact
            />
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Asks guests to sign up once the free preview questions are used. */
export function MockTestGuestGate({
  gateOpen,
  isLoggedIn,
  index,
  setGateOpen,
  onSignUpClick,
  onLoginClick,
  setIndex,
}: {
  gateOpen: boolean;
  isLoggedIn: boolean;
  index: number;
  setGateOpen: Dispatch<SetStateAction<boolean>>;
  onSignUpClick: () => void;
  onLoginClick: () => void;
  setIndex: Dispatch<SetStateAction<number>>;
}) {
  return (
    <>
      {(gateOpen || (!isLoggedIn && index >= GUEST_PREVIEW_LIMIT)) && !isLoggedIn ? (
        <div className="fixed inset-0 z-70 flex items-end justify-center bg-zinc-950/45 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl">
            <h2 className="font-heading text-xl font-semibold">Sign up to continue</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              You have previewed {GUEST_PREVIEW_LIMIT} questions. Create a free account to unlock
              the rest of this mock and save your report.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <LandingCtaButton
                className="w-full"
                onClick={() => {
                  setGateOpen(false);
                  onSignUpClick();
                }}
              >
                Sign up free
              </LandingCtaButton>
              <button
                type="button"
                className="inline-flex h-11 w-full items-center justify-center rounded-full border border-border text-sm font-medium"
                onClick={() => {
                  setGateOpen(false);
                  onLoginClick();
                }}
              >
                Already have an account? Sign in
              </button>
              <button
                type="button"
                className="mt-1 text-sm text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setGateOpen(false);
                  setIndex(Math.min(index, GUEST_PREVIEW_LIMIT - 1));
                }}
              >
                Stay on preview
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
