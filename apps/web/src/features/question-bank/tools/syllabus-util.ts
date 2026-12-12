export const SMALL =
  'rounded px-1.5 text-kiwi-text-2 text-xs hover:bg-kiwi-hover disabled:opacity-40';

/** Moves item `i` by `by` places. */
export function moved<T>(list: readonly T[], i: number, by: number): T[] {
  const out = [...list];
  const [item] = out.splice(i, 1);
  if (item !== undefined) out.splice(Math.max(0, Math.min(out.length, i + by)), 0, item);
  return out;
}
