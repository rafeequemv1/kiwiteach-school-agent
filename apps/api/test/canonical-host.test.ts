import { describe, expect, it } from 'vitest';
import { oldHost } from '../src/middleware/canonical-host';

describe('canonical host', () => {
  it('moves the bare domain and workers.dev to the main address only', () => {
    expect(oldHost('kiwiteach.com', 'www.kiwiteach.com')).toBe(true);
    expect(oldHost('kiwiteach.rafeequemavoor.workers.dev', 'www.kiwiteach.com')).toBe(true);
    expect(oldHost('www.kiwiteach.com', 'www.kiwiteach.com')).toBe(false);
    expect(oldHost('127.0.0.1:8787', '127.0.0.1:8787')).toBe(false);
    expect(oldHost('evil.example', 'www.kiwiteach.com')).toBe(false);
  });
});
