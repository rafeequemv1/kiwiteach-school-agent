import { OPTION_LETTERS, type ToolDoc } from '../doc/toolDoc';

/** On-page preview of a ToolDoc, styled like the printed A4 page. */
/** Shrinks the font so the longest word fits on one line instead of breaking mid-word. */
export function fitFont(text: string, cellPx: number, base: number): number {
  const longest = Math.max(
    0,
    ...String(text)
      .split(/\s+/)
      .map((w) => w.length),
  );
  if (!longest) return base;
  return Math.max(8, Math.min(base, Math.floor((cellPx - 6) / (0.58 * longest))));
}

export function DocPreview({ doc }: { doc: ToolDoc }) {
  return (
    <div
      className="rounded-xl border border-zinc-200 bg-white p-5 text-[13.5px] leading-relaxed text-zinc-900 shadow-xs wrap-anywhere sm:p-8"
      data-testid="doc-preview"
    >
      {doc.blocks.map((b, i) => {
        switch (b.t) {
          case 'title':
            return (
              <h3 key={i} className="text-center text-lg font-bold">
                {b.text}
              </h3>
            );
          case 'subtitle':
            return (
              <p key={i} className="mb-3 text-center text-sm text-zinc-600">
                {b.text}
              </p>
            );
          case 'h':
            return (
              <h4
                key={i}
                className="mb-2 mt-4 border-b border-zinc-300 pb-1 text-[15px] font-semibold"
              >
                {b.text}
              </h4>
            );
          case 'p':
            return (
              <p
                key={i}
                className={`mb-2 ${b.bold ? 'font-semibold' : ''} ${b.italic ? 'italic text-zinc-700' : ''}`}
              >
                {b.text}
              </p>
            );
          case 'note':
            return (
              <p key={i} className="mb-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">
                {b.text}
              </p>
            );
          case 'fields':
            return (
              <div key={i} className="mb-3 flex flex-wrap gap-x-6 gap-y-1">
                {b.items.map(([l, v], k) => (
                  <span key={k} className="whitespace-nowrap">
                    <b>{l}:</b>{' '}
                    {v || (
                      <span className="inline-block w-24 border-b border-zinc-400 align-bottom" />
                    )}
                  </span>
                ))}
              </div>
            );
          case 'ul':
          case 'ol': {
            const Tag = b.t;
            return (
              <Tag
                key={i}
                className={`mb-3 ml-5 ${b.t === 'ol' ? 'list-decimal' : 'list-disc'} space-y-0.5`}
              >
                {b.items.map((it, k) => (
                  <li key={k}>{it}</li>
                ))}
              </Tag>
            );
          }
          case 'q':
            return (
              <div key={i} className="mb-3 break-inside-avoid">
                <div className="flex gap-2">
                  <b className="shrink-0">{b.n}.</b>
                  <span className="min-w-0 flex-1">{b.text}</span>
                  {b.marks ? (
                    <span className="shrink-0 text-xs text-zinc-500">[{b.marks}]</span>
                  ) : null}
                </div>
                {b.options?.length ? (
                  <div className="ml-6 mt-1 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                    {b.options.map((o, k) => (
                      <span key={k}>
                        ({OPTION_LETTERS[k]}) {o}
                      </span>
                    ))}
                  </div>
                ) : null}
                {Array.from({ length: b.lines || 0 }, (_, k) => (
                  <div key={k} className="ml-6 h-6 border-b border-zinc-300" />
                ))}
              </div>
            );
          case 'table':
            return (
              <div key={i} className="mb-3 overflow-x-auto">
                <table className="w-full border-collapse text-[12.5px]">
                  {b.head.length ? (
                    <thead>
                      <tr>
                        {b.head.map((h, k) => (
                          <th
                            key={k}
                            className="border border-zinc-300 bg-zinc-100 px-2 py-1.5 text-left align-bottom font-semibold"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                  ) : null}
                  <tbody>
                    {b.rows.map((r, ri) => (
                      <tr key={ri}>
                        {r.map((c, ci) => (
                          <td key={ci} className="border border-zinc-300 px-2 py-1.5 align-top">
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'lines':
            return (
              <div key={i} className="mb-3">
                {Array.from({ length: b.count }, (_, k) => (
                  <div key={k} className="h-6 border-b border-zinc-300" />
                ))}
              </div>
            );
          case 'grid': {
            const cols = Math.max(1, ...b.cells.map((r) => r.length));
            const ratio = b.cellHmm ? `${b.cellMm ?? 14} / ${b.cellHmm}` : '1 / 1';
            const maxPx = b.cellHmm ? Math.min(cols * 150, 640) : Math.min(cols * 64, 640);
            return (
              <div key={i} className="mb-4 break-inside-avoid">
                {b.caption ? <p className="mb-1 font-semibold">{b.caption}</p> : null}
                <div
                  className="mx-auto grid border-l border-t border-zinc-500"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    maxWidth: `${maxPx}px`,
                  }}
                >
                  {b.cells.flatMap((r, ri) =>
                    Array.from({ length: cols }, (_, ci) => (
                      <div
                        key={`${ri}-${ci}`}
                        className={`relative flex items-center justify-center whitespace-pre-line border-b border-r border-zinc-500 p-0.5 text-center leading-tight ${
                          b.dark?.[ri]?.[ci]
                            ? 'bg-zinc-800'
                            : b.shade?.[ri]?.[ci]
                              ? 'bg-indigo-50 font-semibold'
                              : ''
                        }`}
                        style={{
                          aspectRatio: ratio,
                          overflowWrap: 'normal',
                          fontSize: `${fitFont(r[ci] ?? '', maxPx / cols, b.cellHmm ? 15 : cols > 10 ? 10 : cols > 6 ? 12 : 14)}px`,
                        }}
                      >
                        {b.corner?.[ri]?.[ci] ? (
                          <span className="absolute left-0.5 top-0 text-[8px] leading-none text-zinc-600">
                            {b.corner[ri][ci]}
                          </span>
                        ) : null}
                        {r[ci] ?? ''}
                      </div>
                    )),
                  )}
                </div>
              </div>
            );
          }
          case 'break':
            return (
              <div
                key={i}
                className="my-6 border-t-2 border-dashed border-zinc-300 text-center text-[11px] uppercase text-zinc-400"
                aria-label="Page break"
              />
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
