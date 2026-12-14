import type { TenantDb } from '@kiwiteach/db';
import { FIGURE_SOURCES, type FigureIssueReason, type FigureSource } from '@kiwiteach/shared';
import type { Kysely } from 'kysely';
import { figurePath } from '../forge/figures';
import { EXTENSIONS, type FetchDeps, fetchImage } from './fetch';
import { type FieldKind, findUrls, hostOf, isOurs, rewrite, SOURCES } from './fields';

/**
 * One chunk of the figure copy job (jobs/steps.ts): reads the next rows of
 * one table that mention an http(s) address, copies every outside picture
 * into R2 and rewrites the row, and logs the ones that cannot be copied.
 * The same address in many questions is fetched once: its key is the hash
 * of the address, so a later row (or a second run) finds the stored copy.
 */

export interface ImportDeps extends FetchDeps {
  files: R2Bucket;
  /** Hosts that are ours (the app's own); their addresses are left alone. */
  ownHosts: readonly string[];
  /** The app's origin, for fields that must hold an absolute address. */
  origin: string;
}

export interface FigureCursor {
  /** Index into FIGURE_SOURCES. */
  source: number;
  /** The last row id done in that table. */
  after: string;
}

export const ROWS_PER_CHUNK = 40;
/** Outside fetches per chunk (a Worker invocation allows many more). */
export const FETCHES_PER_CHUNK = 20;
export const IMPORT_PREFIX = 'question-figures/imported/';

type Row = Record<string, string | null>;
type Loose = Kysely<Record<string, Row>>;
export const loose = (db: TenantDb) => db.query as unknown as Loose;

type Resolution =
  | { ok: true; path: string }
  | { ok: false; reason: FigureIssueReason; detail: string | null };

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The R2 key behind a /files/<bucket>/<path> path. */
function keyOf(path: string): string {
  return path
    .slice('/files/'.length)
    .split('/')
    .map((p) => decodeURIComponent(p))
    .join('/');
}

/** Rows of a table after `after` that mention an address in any figure field. */
export function rowsMentioningUrls(
  db: TenantDb,
  source: FigureSource,
  after: string,
  limit: number,
) {
  const spec = SOURCES[source];
  const fields = Object.keys(spec.fields);
  let query = loose(db)
    .selectFrom(spec.table)
    .select(['id', ...fields])
    .where('id', '>', after);
  if (spec.storeSource) {
    query = query.where('source', spec.storeSource === 'pyq' ? '=' : '!=', 'pyq');
  }
  return query
    .where((eb) => eb.or(fields.map((f) => eb(f, 'like', '%http%'))))
    .orderBy('id')
    .limit(limit)
    .execute();
}

/** The outside addresses of one row, by field. */
export function outsideUrls(source: FigureSource, row: Row, ownHosts: readonly string[]) {
  const out: { field: string; kind: FieldKind; urls: string[] }[] = [];
  for (const [field, kind] of Object.entries(SOURCES[source].fields)) {
    const urls = findUrls(kind, row[field]).filter((u) => !isOurs(u, ownHosts));
    if (urls.length > 0) out.push({ field, kind, urls });
  }
  return out;
}

/** Where an address is already stored by us, without fetching it, or null. */
export async function storedCopy(files: R2Bucket, url: string): Promise<string | null> {
  // Old Supabase public buckets were copied to R2 under the same bucket and path.
  const moved = figurePath(url);
  if (moved && (await files.head(keyOf(moved)))) return moved;
  const prefix = `${IMPORT_PREFIX}${(await sha256(url)).slice(0, 40)}.`;
  const listed = await files.list({ prefix, limit: 1 });
  const key = listed.objects[0]?.key;
  return key ? `/files/${key}` : null;
}

async function copy(deps: ImportDeps, url: string): Promise<Resolution> {
  const got = await fetchImage(url, deps);
  if (!got.ok) return got;
  const key = `${IMPORT_PREFIX}${(await sha256(url)).slice(0, 40)}.${EXTENSIONS[got.type]}`;
  await deps.files.put(key, got.bytes, { httpMetadata: { contentType: got.type } });
  return { ok: true, path: `/files/${key}` };
}

async function knownIssues(db: TenantDb, urls: string[]) {
  const rows: {
    source: string;
    row_id: string;
    field: string;
    url: string;
    reason: string;
    detail: string | null;
  }[] = [];
  for (let i = 0; i < urls.length; i += 80) {
    rows.push(
      ...(await db.query
        .selectFrom('figure_import_issues')
        .select(['source', 'row_id', 'field', 'url', 'reason', 'detail'])
        .where('url', 'in', urls.slice(i, i + 80))
        .execute()),
    );
  }
  return rows;
}

export async function importChunk(
  db: TenantDb,
  deps: ImportDeps,
  cursor: FigureCursor,
  retryBroken: boolean,
): Promise<{ copied: number; broken: number; next: FigureCursor | null }> {
  const source = FIGURE_SOURCES[cursor.source];
  if (!source) return { copied: 0, broken: 0, next: null };
  const spec = SOURCES[source];
  const rows = await rowsMentioningUrls(db, source, cursor.after, ROWS_PER_CHUNK);
  const found = rows.map((row) => ({ row, fields: outsideUrls(source, row, deps.ownHosts) }));
  const all = [...new Set(found.flatMap((f) => f.fields.flatMap((x) => x.urls)))];
  const issues = await knownIssues(db, all);
  const logged = new Set(issues.map((i) => `${i.source}|${i.row_id}|${i.field}|${i.url}`));
  const memo = new Map<string, Resolution>();
  if (!retryBroken) {
    for (const i of issues) {
      memo.set(i.url, { ok: false, reason: i.reason as FigureIssueReason, detail: i.detail });
    }
  }
  let fetches = 0;
  let copied = 0;
  let broken = 0;
  let last = cursor.after;
  let processed = 0;
  for (const { row, fields } of found) {
    if (fetches >= FETCHES_PER_CHUNK) break;
    const set: Record<string, string> = {};
    for (const { field, kind, urls } of fields) {
      const map = new Map<string, string>();
      for (const url of urls) {
        let res = memo.get(url);
        if (!res) {
          const stored = await storedCopy(deps.files, url);
          if (stored) res = { ok: true, path: stored };
          else {
            fetches++;
            res = await copy(deps, url);
          }
          memo.set(url, res);
        }
        const key = `${source}|${row.id}|${field}|${url}`;
        if (res.ok) {
          const absolute = spec.absolute?.includes(field);
          if (absolute && !deps.origin.startsWith('https://')) continue;
          map.set(url, absolute ? `${deps.origin}${res.path}` : res.path);
          if (logged.has(key)) await clearIssue(db, source, row.id ?? '', field, url);
        } else if (!logged.has(key) || retryBroken) {
          await logIssue(db, source, row.id ?? '', field, url, res);
          logged.add(key);
          broken++;
        }
      }
      const next = rewrite(kind, row[field] ?? '', map);
      if (next !== null) {
        set[field] = next;
        copied += map.size;
      }
    }
    if (Object.keys(set).length > 0) {
      await loose(db)
        .updateTable(spec.table)
        .set(set)
        .where('id', '=', row.id ?? '')
        .execute();
    }
    last = row.id ?? last;
    processed++;
  }
  const finishedTable = processed === rows.length && rows.length < ROWS_PER_CHUNK;
  const next = finishedTable
    ? cursor.source + 1 < FIGURE_SOURCES.length
      ? { source: cursor.source + 1, after: '' }
      : null
    : { source: cursor.source, after: last };
  return { copied, broken, next };
}

async function clearIssue(db: TenantDb, source: string, rowId: string, field: string, url: string) {
  await db.query
    .deleteFrom('figure_import_issues')
    .where('source', '=', source as FigureSource)
    .where('row_id', '=', rowId)
    .where('field', '=', field)
    .where('url', '=', url)
    .execute();
}

async function logIssue(
  db: TenantDb,
  source: FigureSource,
  rowId: string,
  field: string,
  url: string,
  res: { reason: FigureIssueReason; detail: string | null },
) {
  await clearIssue(db, source, rowId, field, url);
  await db.query
    .insertInto('figure_import_issues')
    .values({
      id: crypto.randomUUID(),
      source,
      row_id: rowId,
      field,
      url,
      host: hostOf(url),
      reason: res.reason,
      detail: res.detail,
    })
    .execute();
}
