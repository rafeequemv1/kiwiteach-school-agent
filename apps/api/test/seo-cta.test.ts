import { describe, expect, it } from 'vitest';
import { ctaFor, ctaKind, splitHero, withInlineCta } from '../src/lib/seo-cta';
import { call } from './support';

describe('sign-up calls to action', () => {
  it.each([
    ['/neet/questions/power-dissipated-circuit-neet-2012-21b69d00', 'question'],
    ['/neet/pyq/2025', 'paper'],
    ['/iiser/pyq/2024/physics', 'paper'],
    ['/iiser/pyq/mathematics/integrals', 'chapter'],
    ['/neet/pyq/botany', 'subject'],
    ['/neet/admit-card', 'cycle'],
    ['/iiser/counselling', 'cycle'],
    ['/iiser/cutoff', 'rank'],
    ['/iiser/institutes/pune', 'rank'],
    ['/neet/chapter-weightage', 'prep'],
    ['/hi/neet/syllabus', 'prep'],
  ])('%s is a %s page', (path, kind) => {
    expect(ctaKind(path)).toBe(kind);
  });

  it('offers the question’s own paper and the exam’s own tests', () => {
    expect(ctaFor('/neet/questions/x-neet-2019-abcdef12').primary.href).toBe('/neet/pyq/2019');
    expect(ctaFor('/iiser/cutoff').primary.href).toBe('/iiser/mock-test');
    expect(ctaFor('/iiser/cutoff').text).toContain('240');
    expect(ctaFor('/neet/cutoff').text).toContain('720');
    expect(ctaFor('/hi/neet/syllabus', 'hi').title).toMatch(/NEET/);
  });

  it('puts the card before the second section and splits the opening', () => {
    expect(withInlineCta('<p>a</p><h2>1</h2><h2>2</h2>', 'C')).toBe(
      '<p>a</p><h2>1</h2>C\n<h2>2</h2>',
    );
    const s = splitHero('<style>x</style>\n<h1>T</h1>\n<p class="lead">L</p>\n<h2>R</h2>');
    expect(s?.hero).toBe('<h1>T</h1>\n<p class="lead">L</p>');
    expect(s?.rest).toBe('<h2>R</h2>');
  });

  it('shows on a live page: header sign-up, hero, card, band and phone bar', async () => {
    const html = await (await call('/iiser/cutoff')).text();
    for (const part of [
      'class="go" href="/signup"',
      'class="hero plain"',
      'class="kt-cta"',
      'class="kt-band plain"',
      'class="kt-bar"',
    ])
      expect(html).toContain(part);
    expect(html.match(/<h1>/g)).toHaveLength(1);
  });
});
