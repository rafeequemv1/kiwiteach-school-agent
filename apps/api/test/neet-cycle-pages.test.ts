import { describe, expect, it } from 'vitest';
import {
  admitCardPage,
  answerKeyPage,
  applicationPage,
  examDatePage,
  reExamPage,
  resultPage,
  whatIsNeetPage,
} from '../src/lib/neet-cycle-pages';
import { call } from './support';

const pages: Array<[string, () => string]> = [
  ['exam-date', examDatePage],
  ['2026-re-exam', reExamPage],
  ['application-form', applicationPage],
  ['admit-card', admitCardPage],
  ['answer-key', answerKeyPage],
  ['result', resultPage],
  ['what-is-neet', whatIsNeetPage],
];

describe('NEET cycle pages', () => {
  it('each has its canonical, FAQ markup and an official source', () => {
    for (const [path, page] of pages) {
      const html = page();
      expect(html).toContain(
        `<link rel="canonical" href="https://www.kiwiteach.com/neet/${path}">`,
      );
      expect(html).toContain('"@type":"FAQPage"');
      expect(html).toMatch(/href="https:\/\/(nta\.ac\.in|nta\.gov\.in|cdnbbsr\.s3waas\.gov\.in)/);
    }
  });

  it('states the official re-exam facts with the notice excerpt', () => {
    const html = reExamPage();
    expect(html).toContain('21 June 2026 (Sunday), 2:00 to 5:15 pm');
    expect(html).toContain('/neet/docs/nta-2026-05-15-re-exam.webp');
    expect(html).toContain('Highlight added by KiwiTeach');
  });

  it('does not invent a 2027 date', () => {
    expect(examDatePage()).toContain('not yet notified the exact NEET (UG) 2027 date');
  });

  it('serves every page to a signed-out visitor', async () => {
    for (const [path] of pages) {
      const res = await call(`/neet/${path}`);
      expect(res.status).toBe(200);
    }
  });
});
