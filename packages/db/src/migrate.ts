import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations', import.meta.url));
const FILE_PATTERN = /^\d{4}_[a-z0-9_]+\.sql$/;
const LOCK_KEY = 727_274_001;

/**
 * Applies new migrations in order, each in its own transaction. A migration
 * that changed after it was applied stops the run: write a new one instead.
 * Runs over a direct connection (never through Hyperdrive).
 */
export async function migrate(adminUrl: string, dir = MIGRATIONS_DIR): Promise<string[]> {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [LOCK_KEY]);
    await client.query('create schema if not exists kt_meta');
    await client.query(`create table if not exists kt_meta.schema_migrations (
      version text primary key,
      checksum text not null,
      applied_at timestamptz not null default now()
    )`);

    const done = new Map<string, string>(
      (await client.query('select version, checksum from kt_meta.schema_migrations')).rows.map(
        (r: { version: string; checksum: string }) => [r.version, r.checksum],
      ),
    );
    const files = (await readdir(dir)).filter((f) => FILE_PATTERN.test(f)).sort();
    const applied: string[] = [];

    for (const file of files) {
      const sql = await readFile(join(dir, file), 'utf8');
      const version = file.replace(/\.sql$/, '');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const previous = done.get(version);
      if (previous !== undefined) {
        if (previous !== checksum) {
          throw new Error(
            `Migration ${file} changed after it was applied. Add a new migration instead.`,
          );
        }
        continue;
      }
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query(
          'insert into kt_meta.schema_migrations (version, checksum) values ($1, $2)',
          [version, checksum],
        );
        await client.query('commit');
        applied.push(version);
      } catch (error) {
        await client.query('rollback');
        throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
      }
    }
    return applied;
  } finally {
    await client.query('select pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {});
    await client.end();
  }
}

/** Lets kt_worker log in. The password comes from the environment, never from a migration. */
export async function setWorkerPassword(adminUrl: string, password: string): Promise<void> {
  if (password.length < 12) throw new Error('kt_worker password must be at least 12 characters');
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await client.query(
      `alter role kt_worker with login password ${client.escapeLiteral(password)}`,
    );
  } finally {
    await client.end();
  }
}
