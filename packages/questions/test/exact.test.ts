import { describe, expect, it } from 'vitest';
import { renderExact } from '../src/latexExact';

const typed = (html: string) =>
  [...html.matchAll(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/g)].map(
    (m) => m[1],
  );

describe('clean past-paper text', () => {
  it('draws formulas exactly as typed', () => {
    const tex = [
      '\\displaystyle\\sum_{k=1}^{26}M^k',
      'e^{i\\pi/4}',
      '51\\times\\left(2\\pi-\\dfrac{2}{51}\\right)/3\\omega',
      '\\mathrm{K_3[Cu(CN)_4]}',
    ];
    const html = renderExact(tex.map((t) => `$${t}$`).join(' and '));
    expect(html).not.toContain('katex-error');
    expect(typed(html)).toEqual(tex);
  });

  it('keeps bold, line breaks and tables, and nothing else', () => {
    expect(renderExact('**Key idea:** a\nb <b>x</b> & c')).toBe(
      '<strong>Key idea:</strong> a<br />b &lt;b&gt;x&lt;/b&gt; &amp; c',
    );
    const table = renderExact('Before\nColumn 1 | Column 2\n(I) $a|b$ | (i) two\nAfter');
    expect(table.match(/<t[hd] /g)).toHaveLength(4);
    expect(table).toMatch(/^Before<br \/><table/);
    expect(table).toMatch(/<\/table>After$/);
    expect(renderExact('$a$ | $b$')).not.toContain('<table');
  });

  it('allows a formula inside bold', () => {
    expect(renderExact('**The $x$ value**')).toMatch(/^<strong>The <span class="katex">/);
  });
});
