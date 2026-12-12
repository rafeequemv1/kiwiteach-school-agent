import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';
import { platformLogoUrl, usePlatformBranding } from './features/shell/use-platform-branding';

/** KiwiTeach's logo and name, from Admin → Branding when set. */
export function Logo() {
  const platform = usePlatformBranding();
  return (
    <div className="flex items-center gap-2 font-semibold text-lg">
      <img
        src={platform.logoVersion ? platformLogoUrl(platform.logoVersion) : '/favicon.svg'}
        alt=""
        width={28}
        height={28}
        className="object-contain"
      />
      <span>{platform.name}</span>
    </div>
  );
}

export function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`rounded-lg bg-brand-500 px-4 py-2.5 font-medium text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-brand-600 focus-visible:outline-offset-2 disabled:opacity-60 ${className}`}
      {...props}
    />
  );
}

export function QuietButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-kiwi-text-2 hover:bg-kiwi-hover focus-visible:outline-2 focus-visible:outline-brand-600 ${className}`}
      {...props}
    />
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  errors?: string[] | undefined;
}

/** A labelled input whose hint and errors are announced with it. */
export function Field({ label, hint, errors = [], ...input }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, errors.length > 0 && errorId].filter(Boolean).join(' ');
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-medium text-sm">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={errors.length > 0 || undefined}
        aria-describedby={describedBy || undefined}
        className="rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 py-2.5 focus-visible:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-500 aria-invalid:border-kiwi-danger"
        {...input}
      />
      {hint && (
        <p id={hintId} className="text-sm text-kiwi-muted">
          {hint}
        </p>
      )}
      {errors.length > 0 && (
        <p id={errorId} className="text-sm text-kiwi-danger">
          {errors.join(' ')}
        </p>
      )}
    </div>
  );
}

export function CenteredMessage({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-center text-kiwi-muted">
      <div role="status">{children}</div>
    </main>
  );
}
