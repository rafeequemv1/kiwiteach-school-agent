const WIDTHS = ['w-11/12', 'w-4/5', 'w-full', 'w-3/4', 'w-5/6', 'w-2/3'];

/** An empty two-column paper whose lines pulse while its questions load. */
export function PaperSkeleton({ label }: { label: string }) {
  return (
    <div className="grid gap-2">
      <p role="status" className="text-[12px] text-kiwi-muted">
        {label}
      </p>
      <div
        aria-hidden="true"
        className="animate-pulse rounded-lg bg-white p-6 shadow-sm motion-reduce:animate-none"
      >
        <div className="mx-auto mb-2 h-4 w-1/3 rounded bg-zinc-300" />
        <div className="mx-auto mb-6 h-3 w-1/2 rounded bg-zinc-200" />
        <div className="grid grid-cols-2 gap-8">
          {['left', 'right'].map((side) => (
            <div key={side} className="grid gap-5">
              {WIDTHS.map((w) => (
                <div key={w} className="grid gap-1.5">
                  <div className={`h-2.5 rounded bg-zinc-300 ${w}`} />
                  <div className="h-2 w-2/5 rounded bg-zinc-200" />
                  <div className="h-2 w-1/3 rounded bg-zinc-200" />
                  <div className="h-2 w-2/5 rounded bg-zinc-200" />
                  <div className="h-2 w-1/3 rounded bg-zinc-200" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
