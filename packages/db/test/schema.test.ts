import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { TABLE_COLUMNS, UNREACHABLE_TABLES, VIRTUAL_TABLES } from '../src';

/** SQLite's own tables behind a virtual table (questions_fts_data, ...). */
const isShadow = (name: string) => VIRTUAL_TABLES.some((v) => name.startsWith(`${v}_`));

describe('schema', () => {
  it('matches the TypeScript table definitions exactly', async () => {
    const { results: tables } = await env.DB.prepare(
      `select name from sqlite_schema
       where type = 'table' and name not like 'sqlite_%' and name not like '_cf_%' and name != 'd1_migrations'
       order by name`,
    ).all<{ name: string }>();
    expect(tables.map((t) => t.name).filter((n) => !isShadow(n))).toEqual(
      [...Object.keys(TABLE_COLUMNS), ...UNREACHABLE_TABLES].sort(),
    );
    for (const [table, columns] of Object.entries(TABLE_COLUMNS)) {
      const { results } = await env.DB.prepare(`select name from pragma_table_info(?)`)
        .bind(table)
        .all<{ name: string }>();
      expect(results.map((c) => c.name).sort(), table).toEqual([...columns].sort());
    }
  });

  it('makes every table STRICT, so SQLite enforces column types', async () => {
    const { results } = await env.DB.prepare(
      `select name, sql from sqlite_schema where type = 'table' and name in (${[
        ...Object.keys(TABLE_COLUMNS),
        ...UNREACHABLE_TABLES,
      ]
        .map(() => '?')
        .join(',')})`,
    )
      .bind(...Object.keys(TABLE_COLUMNS), ...UNREACHABLE_TABLES)
      .all<{ name: string; sql: string }>();
    const plain = results.filter((t) => !(VIRTUAL_TABLES as readonly string[]).includes(t.name));
    expect(plain.length).toBe(results.length - VIRTUAL_TABLES.length);
    for (const t of plain) expect(t.sql, t.name).toMatch(/\)\s*strict(, without rowid)?\s*$/i);
  });

  it('enforces foreign keys', async () => {
    await expect(
      env.DB.prepare(`insert into memberships (school_id, user_id, role) values (?, ?, 'owner')`)
        .bind(crypto.randomUUID(), crypto.randomUUID())
        .run(),
    ).rejects.toThrow(/FOREIGN KEY/);
  });
});
