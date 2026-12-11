import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('paper_results.answers', () => {
  it('holds only A to D, - and * (the check in migration 0040)', async () => {
    const ok = async (answers: string) =>
      (
        await env.DB.prepare(`select ? not glob '*[^-*ABCD]*' as ok`)
          .bind(answers)
          .first<{ ok: number }>()
      )?.ok;
    for (const good of ['', 'ABCD', 'A-*D', '----', '***']) expect(await ok(good), good).toBe(1);
    for (const bad of ['E', 'abc', 'A B', 'A,B', '1']) expect(await ok(bad), bad).toBe(0);
  });
});
