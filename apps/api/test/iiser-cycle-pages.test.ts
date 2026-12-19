import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { INSTITUTES, PROGRAMMES } from '../src/lib/iiser-cycle-pages';

const get = (p: string) => SELF.fetch(`https://www.kiwiteach.com${p}`);

describe('IISER admission-cycle pages', () => {
  it.each([
    ['/iiser/exam-date', '6 June 2027'],
    ['/iiser/registration', '₹2,000'],
    ['/iiser/admit-card', '24 May 2026'],
    ['/iiser/answer-key', '9–13 June 2026'],
    ['/iiser/result', '24 June 2025'],
    ['/iiser/counselling', '₹35,000'],
    ['/iiser/seats', '2,343'],
    ['/iiser/cutoff', 'Overall'.toLowerCase()],
    ['/iiser/institutes', 'Berhampur'],
    ['/iiser/institutes/pune', 'not reachable'.slice(0, 3)],
  ])('%s serves the page with its official facts', async (path, text) => {
    const res = await get(path);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(text);
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain(`<link rel="canonical" href="https://www.kiwiteach.com${path}"`);
  });

  it('404s an unknown institute', async () => {
    expect((await get('/iiser/institutes/delhi')).status).toBe(404);
  });

  it('keeps the seat matrix at the brochure total', () => {
    expect(PROGRAMMES.reduce((s, p) => s + p.seats2026, 0)).toBe(2343);
    expect(INSTITUTES).toHaveLength(7);
  });
});
