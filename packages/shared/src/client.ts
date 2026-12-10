import type * as z from 'zod';
import { ErrorBody, type RouteSpec } from './contract';

type ParamNames<P extends string> = P extends `${string}:${infer Name}/${infer Rest}`
  ? Name | ParamNames<`/${Rest}`>
  : P extends `${string}:${infer Name}`
    ? Name
    : never;

type ParamsInput<R extends RouteSpec> = [ParamNames<R['path']>] extends [never]
  ? { params?: undefined }
  : { params: Record<ParamNames<R['path']>, string> };

type BodyInput<R extends RouteSpec> = R extends { body: infer B extends z.ZodType }
  ? { body: z.input<B> }
  : { body?: undefined };

type QueryInput<R extends RouteSpec> = R extends { query: infer Q extends z.ZodType }
  ? { query?: z.input<Q> }
  : { query?: undefined };

export type CallOptions<R extends RouteSpec> = ParamsInput<R> &
  BodyInput<R> &
  QueryInput<R> & {
    baseUrl?: string;
    token?: string | null;
    fetch?: typeof fetch;
    signal?: AbortSignal;
  };

export class ApiCallError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
    readonly details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiCallError';
  }
}

export function buildPath(path: string, params: Record<string, string> = {}): string {
  return path.replace(/:([A-Za-z]+)/g, (_, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`Missing path parameter "${name}" for ${path}`);
    return encodeURIComponent(value);
  });
}

/** Query string from plain values; undefined and null are left out. */
export function buildQuery(query: object | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** Calls one contract route and validates the response against its schema. */
export async function callApi<R extends RouteSpec>(
  route: R,
  options: CallOptions<R>,
): Promise<z.output<R['response']>> {
  const doFetch = options.fetch ?? fetch;
  const headers: Record<string, string> = { accept: 'application/json' };
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['content-type'] = 'application/json';

  const path = buildPath(route.path, options.params ?? {});
  const url = `${options.baseUrl ?? ''}${path}${buildQuery(options.query)}`;
  const res = await doFetch(url, {
    method: route.method,
    headers,
    body: options.body === undefined ? null : JSON.stringify(options.body),
    signal: options.signal ?? null,
  });

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ErrorBody.safeParse(data);
    if (parsed.success) {
      const { code, message, requestId, details } = parsed.data.error;
      throw new ApiCallError(res.status, code, message, requestId, details);
    }
    throw new ApiCallError(res.status, 'http_error', `Request failed with ${res.status}`);
  }
  return route.response.parse(data) as z.output<R['response']>;
}
