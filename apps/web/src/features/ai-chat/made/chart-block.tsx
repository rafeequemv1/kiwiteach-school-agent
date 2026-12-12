import type { ChartSpec } from '@kiwiteach/shared';
import { lazy, Suspense } from 'react';

/** The chart drawing code loads only when a chart is first shown. */
const ChartView = lazy(() => import('./chart-view'));

/** A chart the assistant drew from the school's data (make_chart), or a saved one. */
export function ChartBlock({ chart, large = false }: { chart: ChartSpec; large?: boolean }) {
  return (
    <Suspense
      fallback={<div className="h-56 w-full animate-pulse rounded-xl bg-kiwi-hover" aria-hidden />}
    >
      <ChartView chart={chart} large={large} />
    </Suspense>
  );
}
