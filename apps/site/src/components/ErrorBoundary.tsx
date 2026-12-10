import React from 'react';

/**
 * Catches render errors in a part of the app so one broken screen does not blank the whole page.
 *
 * - `variant="app"`: last-resort boundary around the whole app (full-page message).
 * - `variant="pane"`: around the main dashboard area; the sidebar keeps working, and the boundary
 *   resets itself when `resetKeys` change (e.g. the user picks another section).
 * - `variant="overlay"`: around full-screen overlays (exam session, paper preview, test creator);
 *   offers "Close" (calls `onReset`) and "Reload".
 *
 * Errors are logged with `label` so they can be found in the console / future error monitoring.
 */

type Variant = 'app' | 'pane' | 'overlay';

type Props = {
  children: React.ReactNode;
  variant?: Variant;
  label?: string;
  /** When any value changes, a caught error is cleared and children render again. */
  resetKeys?: unknown[];
  /** Called when the user dismisses the error (overlay "Close" / pane "Try again"). */
  onReset?: () => void;
};

type State = { error: Error | null };

/** After a deploy, old lazy chunks 404: the fix is a full reload, not a retry. */
export function isChunkLoadError(error: unknown): boolean {
  const msg = String((error as { message?: unknown })?.message ?? error ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\w-]+ failed/i.test(
    msg,
  );
}

function keysChanged(a: unknown[] = [], b: unknown[] = []): boolean {
  return a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(
      `[ErrorBoundary:${this.props.label ?? this.props.variant ?? 'app'}]`,
      error,
      info.componentStack,
    );
  }

  componentDidUpdate(prevProps: Props): void {
    if (this.state.error && keysChanged(prevProps.resetKeys, this.props.resetKeys)) {
      this.setState({ error: null });
    }
  }

  private reset = (): void => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  private reload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    const variant = this.props.variant ?? 'app';
    const staleBuild = isChunkLoadError(error);
    const title = staleBuild ? 'A new version of KiwiTeach is available' : 'Something went wrong';
    const body = staleBuild
      ? 'Reload the page to get the latest version.'
      : variant === 'overlay'
        ? 'This screen hit an error. Online exams autosave your answers, so you can reopen the exam to continue.'
        : 'This part of the page hit an error. Your other work is not affected.';

    const buttons = (
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {!staleBuild && variant !== 'app' && (
          <button
            type="button"
            onClick={this.reset}
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            {variant === 'overlay' ? 'Close' : 'Try again'}
          </button>
        )}
        <button
          type="button"
          onClick={this.reload}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Reload page
        </button>
      </div>
    );

    const card = (
      <div
        role="alert"
        className="mx-4 max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xs"
      >
        <h2 className="text-base font-bold text-zinc-900">{title}</h2>
        <p className="mt-2 text-sm text-zinc-600">{body}</p>
        {buttons}
      </div>
    );

    if (variant === 'pane') {
      return (
        <div className="flex min-h-0 flex-1 items-center justify-center bg-zinc-50 py-16">
          {card}
        </div>
      );
    }
    return (
      <div className="fixed inset-0 z-300 flex items-center justify-center bg-zinc-50">{card}</div>
    );
  }
}

export default ErrorBoundary;
