/**
 * The slice of Cloudflare's D1 API this package uses. Declared here so the
 * package does not depend on the Workers type definitions; the real
 * `D1Database` binding satisfies it.
 */
export interface D1ResultLike<T = unknown> {
  results: T[];
  meta: { changes?: number; last_row_id?: number };
}

export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  all<T = unknown>(): Promise<D1ResultLike<T>>;
}

export interface D1Like {
  prepare(query: string): D1StatementLike;
  batch<T = unknown>(statements: D1StatementLike[]): Promise<D1ResultLike<T>[]>;
}

export type ConstraintKind = 'unique' | 'check' | 'foreign_key' | 'not_null' | 'raised';

/**
 * What kind of constraint a D1 error broke, and its detail: the columns for a
 * unique or check failure, or the message passed to `raise()` in a trigger.
 */
export function constraintOf(err: unknown): { kind: ConstraintKind; detail: string } | null {
  const message = err instanceof Error ? err.message : '';
  if (!message.includes('SQLITE_CONSTRAINT')) return null;
  const known: [ConstraintKind, RegExp][] = [
    ['unique', /UNIQUE constraint failed: ([^:]+)/],
    ['check', /CHECK constraint failed: ([^:]+)/],
    ['foreign_key', /(FOREIGN KEY constraint failed)/],
    ['not_null', /NOT NULL constraint failed: ([^:]+)/],
  ];
  for (const [kind, pattern] of known) {
    const match = pattern.exec(message);
    if (match) return { kind, detail: (match[1] ?? '').trim() };
  }
  const raised = /(?:D1_ERROR: )?([a-z_]+): SQLITE_CONSTRAINT/.exec(message);
  return raised ? { kind: 'raised', detail: raised[1] ?? '' } : null;
}
