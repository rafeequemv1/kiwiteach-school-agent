import { BROCHURE, IAT_SYLLABUS, NEXT_IAT } from '@kiwiteach/shared/iat';
import { describe, expect, it } from 'vitest';
import { IAT_MAX_MARKS, IAT_TOTAL, iiserPatternPage } from '../src/lib/iiser-pattern-page';
import { iiserSyllabusPage } from '../src/lib/iiser-syllabus-page';
import { call } from './support';

describe('IISER exam pattern page', () => {
  const counts = ['Biology', 'Chemistry', 'Mathematics', 'Physics'].flatMap((sec) => [
    { year: 2025, sec, questions: 15 },
    { year: 2017, sec: sec.toLowerCase(), questions: 15 },
  ]);
  const html = iiserPatternPage({ counts });

  it('states the official pattern from the brochure', () => {
    expect(IAT_TOTAL).toBe(60);
    expect(IAT_MAX_MARKS).toBe(240);
    expect(BROCHURE.durationMinutes).toBe(180);
    expect(html).toContain(
      '<link rel="canonical" href="https://www.kiwiteach.com/iiser/exam-pattern">',
    );
    expect(html).toContain('<strong>60 multiple-choice questions</strong>');
    expect(html).toContain('<li>Wrong answer: <strong>−1</strong></li>');
    expect(html).toContain('<strong>total is 240 marks</strong>');
    expect(html).toContain(BROCHURE.url);
    expect(html).toContain('"@type":"FAQPage"');
  });

  it('says the IAT 2027 brochure is not out yet', () => {
    expect(NEXT_IAT.brochureOut).toBe(false);
    expect(html).toContain('The IAT 2027 brochure is not out yet');
    expect(html).toContain('Sunday, 6 June 2027');
  });

  it('adds each paper’s subject split from our papers, oldest first', () => {
    expect(html).toContain('Every paper had 15 questions in each of the four subjects.');
    expect(html.indexOf('>IAT 2017<')).toBeLessThan(html.indexOf('>IAT 2025<'));
    expect(html).toContain('<a href="/iiser/pyq/2017/mathematics">15</a>');
  });

  it('does not claim an even split when a paper differs', () => {
    const uneven = iiserPatternPage({ counts: [{ year: 2019, sec: 'Biology', questions: 14 }] });
    expect(uneven).not.toContain('Every paper had');
  });

  it('is served to a signed-out visitor', async () => {
    const res = await call('/iiser/exam-pattern');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('IISER IAT exam pattern');
  });
});

describe('IISER syllabus page', () => {
  const html = iiserSyllabusPage({
    counts: [
      { sec: 'Physics', chapter: 'Current Electricity', year: 2024, questions: 2 },
      { sec: 'Physics', chapter: 'Current Electricity', year: 2025, questions: 1 },
      { sec: 'Physics', chapter: 'Gravitation', year: 2025, questions: 1 },
      { sec: 'Biology', chapter: null, year: 2025, questions: 3 },
    ],
  });

  it('lists the brochure’s chapters for every subject', () => {
    expect(IAT_SYLLABUS.map((s) => s.subject)).toEqual([
      'Biology',
      'Chemistry',
      'Mathematics',
      'Physics',
    ]);
    expect(html).toContain(
      '<link rel="canonical" href="https://www.kiwiteach.com/iiser/syllabus">',
    );
    expect(html).toContain(
      '<li>Semiconductor Electronics: Materials, Devices and Simple Circuits</li>',
    );
    expect(html).toContain('<strong>Genetics and Evolution</strong>');
    expect(html).toContain('No IAT 2027 syllabus has been published yet');
  });

  it('counts our questions per chapter name, most asked first', () => {
    expect(html).toContain(
      '<tr><td>Current Electricity</td><td class="r">3</td><td class="r">1.5</td><td class="r">2 of 2</td></tr>',
    );
    expect(html.indexOf('<td>Current Electricity</td>')).toBeLessThan(
      html.indexOf('<td>Gravitation</td>'),
    );
    // Untagged questions are not shown as a chapter.
    expect(html).not.toContain('Biology questions by chapter');
  });

  it('is served to a signed-out visitor', async () => {
    const res = await call('/iiser/syllabus');
    expect(res.status).toBe(200);
  });
});
