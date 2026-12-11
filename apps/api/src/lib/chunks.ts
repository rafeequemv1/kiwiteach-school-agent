/**
 * D1 allows 100 bound values per statement. A query with `in (<ids>)` binds
 * one value per id, so long id lists are split and run once per chunk; 90 ids
 * leaves room for the query's other values (school id, month, ...).
 */
export const IN_CHUNK = 90;

/** Splits `ids` into chunks of at most `size`. */
export function chunk<T>(ids: readonly T[], size = IN_CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}

/** Runs `run` once per chunk of `ids` and concatenates the rows; none for no ids. */
export async function inChunks<T, R>(
  ids: readonly T[],
  run: (chunk: T[]) => Promise<R[]>,
  size = IN_CHUNK,
): Promise<R[]> {
  const parts = await Promise.all(chunk(ids, size).map(run));
  return parts.flat();
}
