import type { TenantDb } from '@kiwiteach/db';
import { FIGURE_SOURCES } from '@kiwiteach/shared';
import { figurePath } from '../forge/figures';
import { fetchImage } from './fetch';
import { hostOf } from './fields';
import { type ImportDeps, outsideUrls, rowsMentioningUrls, storedCopy } from './run';

/**
 * The dry run behind "Check figures": counts outside figure addresses by
 * table and host, how many already have a copy in our storage, and tries a
 * few live (nothing is stored or changed). Very large banks are read up to
 * a limit; the answer says when it stopped early.
 */

const PAGE = 500;
export const CHECK_MAX_ROWS = 6000;
const STORED_CHECKS = 100;
const PROBES = 5;

export async function checkFigures(db: TenantDb, deps: ImportDeps, maxRows = CHECK_MAX_ROWS) {
  const urls = new Set<string>();
  const bySource: Record<string, number> = {};
  let scanned = 0;
  let rows = 0;
  let truncated = false;
  for (const source of FIGURE_SOURCES) {
    let after = '';
    bySource[source] = 0;
    for (;;) {
      if (scanned >= maxRows) {
        truncated = true;
        break;
      }
      const page = await rowsMentioningUrls(db, source, after, Math.min(PAGE, maxRows - scanned));
      scanned += page.length;
      for (const row of page) {
        const found = outsideUrls(source, row, deps.ownHosts);
        if (found.length === 0) continue;
        rows++;
        for (const f of found) {
          bySource[source] = (bySource[source] ?? 0) + f.urls.length;
          for (const u of f.urls) urls.add(u);
        }
      }
      const lastId = page.at(-1)?.id;
      if (page.length < PAGE || !lastId) break;
      after = lastId;
    }
    if (truncated) break;
  }
  const hosts = new Map<string, number>();
  for (const u of urls) hosts.set(hostOf(u), (hosts.get(hostOf(u)) ?? 0) + 1);
  const list = [...urls];
  let alreadyStored = 0;
  for (const u of list.slice(0, STORED_CHECKS))
    if (await storedCopy(deps.files, u)) alreadyStored++;
  const probes = [];
  for (const url of list.filter((u) => !figurePath(u)).slice(0, PROBES)) {
    const got = await fetchImage(url, deps);
    probes.push(
      got.ok
        ? { url, ok: true, reason: null, detail: null }
        : { url, ok: false, reason: got.reason, detail: got.detail },
    );
  }
  const broken = await db.query
    .selectFrom('figure_import_issues')
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .executeTakeFirstOrThrow();
  return {
    scanned,
    truncated,
    external: urls.size,
    rows,
    alreadyStored,
    bySource,
    byHost: [...hosts]
      .map(([host, count]) => ({ host, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20),
    probes,
    broken: Number(broken.n),
  };
}
