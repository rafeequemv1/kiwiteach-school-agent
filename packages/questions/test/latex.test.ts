import { describe, expect, it, vi } from 'vitest';

vi.mock('katex/dist/katex.min.css', () => ({}));
const { parsePseudoLatexAndMath, parsePseudoLatexAndMathAllowTables } = await import(
  '../src/latexParser'
);

describe('question text renderer', () => {
  it('renders maths and chemistry with KaTeX', () => {
    expect(parsePseudoLatexAndMath('Find $x^2$')).toContain('class="katex"');
    expect(parsePseudoLatexAndMath('$\\ce{H2O}$')).toContain('class="katex"');
  });

  it('keeps an answer blank on one line', () => {
    expect(parsePseudoLatexAndMath('is \uFF3F\uFF3F\uFF3F.')).toBe(
      'is \uFF3F\u2060\uFF3F\u2060\uFF3F.',
    );
  });

  it('escapes HTML in plain text', () => {
    const html = parsePseudoLatexAndMath('<img src=x onerror=alert(1)> & "q"');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it.each([
    '$\\href{javascript:alert(1)}{x}$',
    '$\\url{javascript:alert(1)}$',
    '$\\includegraphics{https://example.com/x.png}$',
    '$\\htmlStyle{background:url(x)}{x}$',
    '$\\htmlClass{evil}{x}$',
  ])('makes no links, images or markup from %s', (text) => {
    for (const render of [parsePseudoLatexAndMath, parsePseudoLatexAndMathAllowTables]) {
      const html = render(text);
      expect(html).not.toMatch(/href=|<img|javascript:alert\(1\)"|class="evil"|style="background/);
    }
  });
});
