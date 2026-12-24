import { expect, it } from 'vitest';
import { paperSources, shortSource } from './paper-source';

it('credits the body that held the exam that year', () => {
  expect(paperSources('neet', 2018)[0]).toMatchObject({ short: 'CBSE', papers: 'NEET (UG) 2018' });
  expect(paperSources('neet', 2015)[0]).toMatchObject({ short: 'CBSE', papers: 'AIPMT 2015' });
  expect(paperSources('neet', 2019)[0]).toMatchObject({ short: 'NTA', papers: 'NEET (UG) 2019' });
  expect(paperSources('iiser-iat', 2024)[0]?.papers).toBe('IISER Aptitude Test 2024');
  expect(shortSource('neet', null)).toBe('Source: CBSE, NTA');
  expect(shortSource('jee-main', 2026)).toBe('Source: NTA, jeemain.nta.nic.in');
  expect(paperSources('jee-main-paper-2', 2025)[0]).toMatchObject({
    short: 'NTA, jeemain.nta.nic.in',
    papers: 'JEE (Main) Paper 2, 2025',
  });
  expect(paperSources('cuet', 2024)).toEqual([]);
});
