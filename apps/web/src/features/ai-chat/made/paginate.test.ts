import { describe, expect, it } from 'vitest';
import { paginate } from './paginate';
import { paperRichHtml, pipeTablesToHtml } from './paper-rich';

describe('pages', () => {
  it('fills pages in order, with less room on the first', () => {
    const b = (h: number, keepWithNext = false) => ({ height: h, keepWithNext });
    expect(paginate([b(40), b(40), b(40), b(40)], 90, 120)).toEqual([[[0, 1]], [[2, 3]]]);
    // A heading moves on with its first question.
    expect(paginate([b(50), b(20, true), b(40)], 100, 100)).toEqual([[[0]], [[1, 2]]]);
    // Too tall for any page: a page of its own.
    expect(paginate([b(10), b(500), b(10)], 100, 100)).toEqual([[[0]], [[1]], [[2]]]);
    // Two columns, left then right.
    expect(paginate([b(60), b(60), b(60)], 100, 100, 2)).toEqual([[[0], [1]], [[2]]]);
    // A part-filled last page shares its blocks between the columns.
    expect(paginate([b(10), b(10), b(10), b(10)], 100, 100, 2)).toEqual([
      [
        [0, 1],
        [2, 3],
      ],
    ]);
    expect(paginate([b(10), b(10, true), b(10), b(10)], 100, 100, 2)).toEqual([[[0], [1, 2, 3]]]);
    expect(paginate([], 100, 100)).toEqual([[[]]]);
  });
});

describe('old paper text', () => {
  it('turns pipe tables into bordered tables and renders maths and chemistry', () => {
    expect(pipeTablesToHtml('Fill in:\n| Lens | f |\n|---|---|\n| convex | +10 |\nDone')).toBe(
      'Fill in:\n<table class="desc-exam-table"><thead><tr><th>Lens</th><th>f</th></tr></thead><tbody><tr><td>convex</td><td>+10</td></tr></tbody></table>\nDone',
    );
    const html = paperRichHtml('Balance $\\ce{H2 + O2 -> H2O}$; $f = \\frac{R}{2}$\n**Hint**');
    expect(html.match(/class="katex"/g)?.length).toBe(2);
    expect(html).toContain('<br');
    expect(html).toContain('<b>Hint</b>');
    expect(paperRichHtml('<script>alert(1)</script> see https://x.example')).not.toContain(
      '<script',
    );
  });
});
