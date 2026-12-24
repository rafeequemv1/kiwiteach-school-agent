import { useEffect, useRef } from 'react';
import { kiwiApi } from '@/lib/kiwiApi';

/** TestStartBody and TestFinishBody in packages/shared/src/admin-usage.ts. */
export type TestRecord =
  | { kind: 'pyq'; exam: string; year: number; paper?: string; questionCount: number }
  | { kind: 'mock' | 'test'; slug: string };
type Result = { correct: number; wrong: number; durationSeconds: number };

const PATH = '/api/me/tests';

/**
 * Notes that a signed-in person opened this test, and their result once they
 * submit. The test never waits for it and goes on without it if it fails.
 */
export function useTestRecord(
  record: TestRecord | undefined,
  isSubmitted: boolean,
  result: () => Result,
) {
  const started = useRef<Promise<string | null> | null>(null);
  const finished = useRef(false);
  const latest = useRef(result);
  latest.current = result;

  useEffect(() => {
    if (!record || started.current) return;
    started.current = kiwiApi<{ attemptId: string }>(PATH, {
      method: 'POST',
      body: JSON.stringify(record),
    })
      .then((r) => r.attemptId)
      .catch(() => null);
  }, [record]);

  useEffect(() => {
    if (!isSubmitted || finished.current || !started.current) return;
    finished.current = true;
    const body = JSON.stringify(latest.current());
    void started.current
      .then((id) =>
        id ? kiwiApi(`${PATH}/${id}/finish`, { method: 'POST', body, keepalive: true }) : null,
      )
      .catch(() => null);
  }, [isSubmitted]);
}
