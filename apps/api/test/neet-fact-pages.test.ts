import { describe, expect, it } from 'vitest';
import { eligibilityPage, examDayPage } from '../src/lib/neet-fact-pages';
import { call } from './support';

describe('NEET fact pages', () => {
  it('eligibility states the official age, subjects and percentiles', () => {
    const html = eligibilityPage();
    expect(html).toContain(
      '<link rel="canonical" href="https://www.kiwiteach.com/neet/eligibility">',
    );
    expect(html).toContain('born on or before 31 December 2009');
    expect(html).toContain('<tr><td>Upper age limit</td><td>None</td></tr>');
    expect(html).toContain('<tr><td>PwBD: UR, General-EWS</td><td>45th</td></tr>');
    expect(html).toContain('"@type":"FAQPage"');
  });

  it('exam day states the timeline and what to bring', () => {
    const html = examDayPage();
    expect(html).toContain('<tr><td>1:30 pm</td><td>Last entry; gates close</td></tr>');
    expect(html).toContain('APAAR ID');
    expect(html).toContain('href="/neet/eligibility"');
  });

  it('serves both pages to a signed-out visitor', async () => {
    for (const p of ['/neet/eligibility', '/neet/exam-day']) {
      const res = await call(p);
      expect(res.status).toBe(200);
    }
  });
});
