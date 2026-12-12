/**
 * A short in-memory cache for platform settings the app reads on every
 * request (branding, AI models, published prompts). Each Worker isolate keeps
 * its own copy for `ttlMs`; a change made through this isolate forgets it at
 * once, other isolates see it when their copy expires.
 */

const store = new Map<string, { until: number; value: Promise<unknown> }>();

export function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.until > Date.now()) return hit.value as Promise<T>;
  const value = load();
  store.set(key, { until: Date.now() + ttlMs, value });
  // A failed read is not kept: the next request tries again.
  value.catch(() => {
    if (store.get(key)?.value === value) store.delete(key);
  });
  return value;
}

export function forget(key: string): void {
  store.delete(key);
}
