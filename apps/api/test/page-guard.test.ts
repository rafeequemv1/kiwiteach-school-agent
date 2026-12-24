import { describe, expect, it } from 'vitest';
import { withDbRetry } from '../src/lib/page-guard';
import { call } from './support';

/** Public pages when the database is busy (lib/page-guard.ts). */
const busy = () => new Error('D1_ERROR: D1 DB is overloaded. Requests queued for too long.');

describe('page reads', () => {
  it('tries again while the database is busy', async () => {
    let calls = 0;
    const read = async () => {
      calls++;
      if (calls < 3) throw busy();
      return 'page';
    };
    expect(await withDbRetry(read, [1, 1, 1])).toBe('page');
    expect(calls).toBe(3);
  });

  it('gives up after the last try, and never repeats another error', async () => {
    let calls = 0;
    const fail = (err: Error) => async () => {
      calls++;
      throw err;
    };
    await expect(withDbRetry(fail(busy()), [1, 1])).rejects.toThrow('overloaded');
    expect(calls).toBe(3);
    calls = 0;
    await expect(withDbRetry(fail(new Error('D1_ERROR: no such column')), [1])).rejects.toThrow();
    expect(calls).toBe(1);
  });

  it('still answers unknown pages with 404', async () => {
    const res = await call('/neet/questions/no-such-question');
    expect(res.status).toBe(404);
  });
});
