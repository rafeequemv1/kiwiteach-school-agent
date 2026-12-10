import { Lock } from 'lucide-react';
import type { B2cMockQuestion } from '../../../services/b2cMockTests';
import {
  parsePseudoLatexAndMath,
  parsePseudoLatexAndMathAllowSafeHtml,
} from '../../../utils/latexParser';

export const GUEST_PREVIEW_LIMIT = 3;

export function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const RICH_HTML_CLASS =
  'math-content prose prose-sm mt-3 max-w-none text-foreground ' +
  '[&_.katex]:text-[1.05em] ' +
  '[&_table]:my-3 [&_table]:w-full [&_table]:min-w-[16rem] [&_table]:border-collapse [&_table]:text-sm ' +
  '[&_th]:border [&_th]:border-border [&_th]:bg-muted/60 [&_th]:px-2.5 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold ' +
  '[&_td]:border [&_td]:border-border [&_td]:px-2.5 [&_td]:py-2 ' +
  '[&_.table-scroll]:-mx-1 [&_.table-scroll]:overflow-x-auto [&_.table-scroll]:pb-1';

export function renderMockStem(html: string): string {
  return parsePseudoLatexAndMathAllowSafeHtml(html || '(No stem)');
}

export function renderMockOption(html: string): string {
  return parsePseudoLatexAndMath(html || '');
}

export function QuestionNavGrid({
  questions,
  index,
  answers,
  isLoggedIn,
  onJump,
  compact,
}: {
  questions: B2cMockQuestion[];
  index: number;
  answers: Record<string, string>;
  isLoggedIn: boolean;
  onJump: (i: number) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`grid gap-1.5 ${compact ? 'grid-cols-8 sm:grid-cols-10' : 'grid-cols-8 sm:grid-cols-10 md:grid-cols-12'}`}
      role="listbox"
      aria-label="Question navigation"
    >
      {questions.map((q, i) => {
        const answered = Boolean(answers[q.id]);
        const current = i === index;
        const locked = !isLoggedIn && i >= GUEST_PREVIEW_LIMIT;
        return (
          <button
            key={q.id}
            type="button"
            role="option"
            aria-selected={current}
            aria-label={`Question ${i + 1}${answered ? ', answered' : ''}${locked ? ', locked — sign up' : ''}`}
            onClick={() => onJump(i)}
            className={[
              'relative flex h-9 min-w-0 items-center justify-center rounded-lg text-xs font-semibold transition',
              'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40',
              current && !locked
                ? 'bg-primary text-primary-foreground shadow-xs'
                : current && locked
                  ? 'bg-primary/40 text-primary-foreground ring-2 ring-primary/30'
                  : answered
                    ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                    : locked
                      ? 'bg-zinc-200/80 text-zinc-400 opacity-70 hover:opacity-90'
                      : 'bg-muted text-foreground hover:bg-muted/80',
            ].join(' ')}
          >
            {i + 1}
            {locked ? (
              <Lock className="absolute right-0.5 top-0.5 h-2.5 w-2.5 opacity-70" aria-hidden />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
