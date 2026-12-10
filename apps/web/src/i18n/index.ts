import { en, type MessageKey } from './en';

export type { MessageKey } from './en';

/** The UI string for `key`, with {placeholders} filled from `vars`. */
export function t(key: MessageKey, vars: Record<string, string | number> = {}): string {
  return en[key].replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/** A message for an API error code, if we have one. */
export function errorMessage(code: string): string | null {
  const key = `error.${code}`;
  return key in en ? en[key as MessageKey] : null;
}
