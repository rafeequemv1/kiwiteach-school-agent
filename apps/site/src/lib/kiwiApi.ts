/**
 * Calls to the KiwiTeach API on this site's own origin (Cloudflare Worker).
 * The session cookie goes along automatically; errors carry the API's message.
 */
export async function kiwiApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('accept', 'application/json');
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}
