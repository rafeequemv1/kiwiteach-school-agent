import { ApiError } from '../errors';

export interface PgError {
  code: string;
  constraint: string | undefined;
  hint: string | undefined;
}

/** The SQLSTATE and related fields of a Postgres error, or null for anything else. */
export function asPgError(err: unknown): PgError | null {
  if (typeof err !== 'object' || err === null) return null;
  const { code, constraint, hint } = err as Record<string, unknown>;
  if (typeof code !== 'string' || !/^[0-9A-Z]{5}$/.test(code)) return null;
  return {
    code,
    constraint: typeof constraint === 'string' ? constraint : undefined,
    hint: typeof hint === 'string' ? hint : undefined,
  };
}

/** Database errors any route can hit, as retryable 503s. Null for everything else. */
export function databaseUnavailable(err: unknown): ApiError | null {
  const pg = asPgError(err);
  if (!pg) return null;
  const retry = (code: string, message: string) => new ApiError(503, code, message, { cause: err });
  if (pg.code === '57014') return retry('db_timeout', 'That took too long. Please try again.');
  if (pg.code === '40001' || pg.code === '40P01') return retry('db_conflict', 'Please try again.');
  if (pg.code.startsWith('08') || pg.code.startsWith('53') || pg.code.startsWith('57P')) {
    return retry('db_unavailable', 'The service is busy. Please try again in a moment.');
  }
  return null;
}
