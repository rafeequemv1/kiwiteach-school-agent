type Level = 'info' | 'warn' | 'error';

/**
 * One JSON line per event; Workers Logs indexes the fields. Never pass tokens,
 * emails or row data. Requests themselves are already logged by the platform,
 * so log only what it cannot see: errors and their causes.
 */
export function log(level: Level, msg: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ level, msg, ...fields });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export function errorFields(err: unknown): Record<string, unknown> {
  if (!(err instanceof Error)) return { error: String(err) };
  const code = (err as { code?: unknown }).code;
  return {
    error: err.name,
    message: err.message,
    ...(typeof code === 'string' && { code }),
    stack: err.stack,
  };
}
