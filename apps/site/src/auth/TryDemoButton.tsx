import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { kiwiApi } from '../lib/kiwiApi';

/**
 * "Try a demo": opens the dashboard in a sample school, no sign-up needed.
 * The demo and everything changed in it is deleted after 24 hours.
 */
export function TryDemoButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const { redirect } = await kiwiApi<{ redirect: string }>('/api/auth/demo', {
        method: 'POST',
      });
      window.location.assign(redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the demo.');
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 w-full text-xs"
        disabled={busy}
        onClick={() => void start()}
      >
        {busy ? 'Opening the demo…' : 'Try a demo school — no sign-up'}
      </Button>
      {error ? (
        <p role="alert" className="text-[11px] text-red-600">
          {error}
        </p>
      ) : (
        <p className="text-[10.5px] text-muted-foreground">Sample data. Resets after 24 hours.</p>
      )}
    </div>
  );
}
