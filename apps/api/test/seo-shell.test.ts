import { describe, expect, it } from 'vitest';
import { CONTENT_UPDATED, fitDescription, longDate } from '../src/lib/pyq-subject-page';
import { call } from './support';

describe('page shell SEO', () => {
  it('fits a description in 160 characters, at a sentence when it can', () => {
    const long =
      'NEET (UG) exam day rules from the NTA 2026 bulletin: entry from 11 am and last entry 1:30 pm. Admit card, photos and photo ID to bring; dress code; barred items such as pens, watches and water bottles.';
    expect(fitDescription(long)).toBe(
      'NEET (UG) exam day rules from the NTA 2026 bulletin: entry from 11 am and last entry 1:30 pm.',
    );
    const words = 'word '.repeat(60);
    expect(fitDescription(words).length).toBeLessThanOrEqual(160);
    expect(fitDescription(words).endsWith('…')).toBe(true);
    expect(fitDescription('Short.')).toBe('Short.');
  });

  it('writes the update date', () => {
    expect(longDate('2026-12-19')).toBe('19 December 2026');
    expect(longDate('2026-12-19', 'hi')).toBe('19 दिसंबर 2026');
  });

  it('shows the date, publisher and site identity on worker pages', async () => {
    const html = await (await call('/neet/cutoff')).text();
    expect(html).toContain(`"dateModified":"${CONTENT_UPDATED}"`);
    expect(html).toContain('"publisher":{"@id":"https://www.kiwiteach.com/#organization"}');
    expect(html).toContain('"sameAs":["https://x.com/kiwiteach"');
    expect(html).toContain(`<time datetime="${CONTENT_UPDATED}">`);
    const meta = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
    expect(meta.length).toBeLessThanOrEqual(160);
  });

  it('moves a trailing slash to the page address for good', async () => {
    const res = await call('/neet/pyq/?x=1');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/neet/pyq?x=1');
  });
});
