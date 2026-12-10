import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/migrate';
import { asAdmin, createTestDatabase, type TestDatabase } from './helpers';

let t: TestDatabase;

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t?.drop();
});

describe('migrate', () => {
  it('applies nothing the second time', async () => {
    expect(await migrate(t.adminUrl)).toEqual([]);
  });

  it('stops if an applied migration was edited', async () => {
    await asAdmin(t.adminUrl, (c) =>
      c.query(
        `update kt_meta.schema_migrations set checksum = 'edited' where version = '0001_foundation'`,
      ),
    );
    await expect(migrate(t.adminUrl)).rejects.toThrow(/changed after it was applied/);
  });
});
