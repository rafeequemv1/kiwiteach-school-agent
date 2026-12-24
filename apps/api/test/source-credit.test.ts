import { describe, expect, it } from 'vitest';
import { creditForPath } from '../src/lib/source-credit';

describe('the source credit of a page with past questions', () => {
  it('names the body that set that year’s paper and links to it', () => {
    expect(creditForPath('/neet/pyq/2024/physics')).toContain('href="https://neet.nta.nic.in/"');
    expect(creditForPath('/neet/pyq/2016/analysis')).toContain('href="https://www.cbse.gov.in/"');
    expect(creditForPath('/neet/pyq/2016/analysis')).not.toContain('nta.nic.in');
    expect(creditForPath('/iiser/pyq/2023/biology')).toContain('https://www.iiseradmission.in/');
  });

  it('names every body on pages that mix years, and nothing elsewhere', () => {
    const chapter = creditForPath('/neet/pyq/physics/gravitation');
    expect(chapter).toContain('CBSE');
    expect(chapter).toContain('NTA');
    expect(creditForPath('/iiser/mock-test/1')).toBe('');
    expect(creditForPath('/neet/syllabus')).toBe('');
  });
});
