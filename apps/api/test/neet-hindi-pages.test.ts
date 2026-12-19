import { describe, expect, it } from 'vitest';
import { whatIsNeetPage } from '../src/lib/neet-cycle-pages';
import {
  hiPatternPage,
  hiSyllabusPage,
  hiWhatIsNeetPage,
  UNIT_TITLES_HI,
} from '../src/lib/neet-hindi-pages';
import { NEET_SYLLABUS } from '../src/lib/neet-syllabus';
import type { ChapterYear } from '../src/lib/pyq-chapter-page';
import { patternPage } from '../src/lib/pyq-pattern-page';
import { syllabusPage } from '../src/lib/pyq-syllabus-page';
import { call } from './support';

const index: ChapterYear[] = [
  {
    subject: 'Physics',
    slug: 'current-electricity',
    name: 'Current Electricity',
    class: 12,
    number: 3,
    year: 2024,
    session: 'main',
    questions: 4,
  },
  {
    subject: 'Zoology',
    slug: 'evolution',
    name: 'Evolution',
    class: 12,
    number: 6,
    year: 2023,
    session: 'main',
    questions: 3,
  },
];
const papers = [
  { year: 2023, session: 'main', questions: 200 },
  { year: 2024, session: 'main', questions: 200 },
];

const ORIGIN = 'https://www.kiwiteach.com';
const pairs = (en: string, hi: string) => [
  `<link rel="alternate" hreflang="en-IN" href="${ORIGIN}${en}">`,
  `<link rel="alternate" hreflang="hi-IN" href="${ORIGIN}${hi}">`,
  `<link rel="alternate" hreflang="x-default" href="${ORIGIN}${en}">`,
];

describe('Hindi NEET pages', () => {
  it('gives every syllabus unit a Hindi title', () => {
    const keys = NEET_SYLLABUS.flatMap((s) => s.units.map((u) => `${s.key}/${u.unit}`));
    expect(Object.keys(UNIT_TITLES_HI).sort()).toEqual([...keys].sort());
  });

  it('are Hindi pages that point to their English pages, and back', () => {
    const cases: [string, string, string, string][] = [
      ['/neet/what-is-neet', '/hi/neet/what-is-neet', hiWhatIsNeetPage(), whatIsNeetPage()],
      [
        '/neet/exam-pattern',
        '/hi/neet/exam-pattern',
        hiPatternPage({ index, papers }),
        patternPage({ index, papers }),
      ],
      ['/neet/syllabus', '/hi/neet/syllabus', hiSyllabusPage({ index }), syllabusPage({ index })],
    ];
    for (const [en, hi, hiHtml, enHtml] of cases) {
      expect(hiHtml).toContain('<html lang="hi-IN">');
      expect(hiHtml).toContain(`<link rel="canonical" href="${ORIGIN}${hi}">`);
      expect(hiHtml).toContain('"inLanguage":"hi-IN"');
      expect(enHtml).toContain('<html lang="en-IN">');
      for (const link of pairs(en, hi)) {
        expect(hiHtml).toContain(link);
        expect(enHtml).toContain(link);
      }
    }
  });

  it('state the same official facts as the English pages', () => {
    const what = hiWhatIsNeetPage();
    expect(what).toContain('NEET क्या है');
    expect(what).toContain('180 अनिवार्य');
    expect(what).toContain('2 मई 2027');
    const pattern = hiPatternPage({ index, papers });
    expect(pattern).toContain('<strong>+4</strong>');
    expect(pattern).toContain('<strong>−1</strong>');
    expect(pattern).toContain('202602081576322299.pdf');
    const syl = hiSyllabusPage({ index });
    expect(syl).toContain('इकाई 12: विद्युत धारा <span class="n">(Current Electricity)</span>');
    expect(syl).toContain('U-14023/19/NEET (UG Exam)/UGMEB');
    expect(syl).toContain(
      '<a href="/neet/pyq/physics/current-electricity">Current Electricity</a>',
    );
  });

  it('are served to a signed-out visitor', async () => {
    for (const path of ['/hi/neet/what-is-neet', '/hi/neet/exam-pattern', '/hi/neet/syllabus']) {
      const res = await call(path);
      expect(res.status).toBe(200);
      expect(await res.text()).toContain('lang="hi-IN"');
    }
  });
});
