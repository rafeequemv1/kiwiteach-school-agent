import type { ReactNode, TextareaHTMLAttributes } from 'react';
import { useId } from 'react';
import { t } from '../../i18n';
import type { LatexProblem } from './latex-check';

/** Small pieces the admin labs share. */

export const INPUT =
  'rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 py-2.5 focus-visible:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-500';
export const SELECT = 'h-9 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2';

interface AreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
}

/** A labelled textarea with a hint. */
export function TextArea({ label, hint, className = '', ...area }: AreaProps) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-medium text-sm">
        {label}
      </label>
      <textarea
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${INPUT} font-mono text-sm ${className}`}
        {...area}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-kiwi-muted text-sm">
          {hint}
        </p>
      )}
    </div>
  );
}

/** A titled panel inside a lab page. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid min-w-0 gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function problemText(p: LatexProblem): string {
  if (p.kind === 'katex') return t('latex.problem.katex', { detail: p.detail });
  if (p.kind === 'raw') return t('latex.problem.raw', { detail: p.detail });
  return t('latex.problem.dollar');
}

export function ProblemList({ problems }: { problems: LatexProblem[] }) {
  if (problems.length === 0) {
    return <p className="text-kiwi-muted text-sm">{t('latex.noProblems')}</p>;
  }
  return (
    <ul className="grid list-disc gap-1 pl-5 text-kiwi-danger text-sm">
      {problems.map((p) => (
        <li key={`${p.kind}${p.detail}`} className="break-words">
          {problemText(p)}
        </li>
      ))}
    </ul>
  );
}
