import { describe, expect, it } from 'vitest';
import { markdownText, paperFromName, paperHtmlText, refRows } from './ref-parse';

const MATHPIX_HTML = `<html><body><div id="preview-content">
<p>1. A lens has power <span class="math-inline"><mjx-container><svg><path d="M0"/></svg><mjx-assistive-mml><math><mi>P</mi><annotation encoding="application/x-tex">P = 2\\,\\text{D}</annotation></math></mjx-assistive-mml></mjx-container></span>. Its focal length is</p>
<p><img src="https://cdn.mathpix.com/cropped/lens.jpg?height=100"></p>
<p>(A) 50 cm</p><p>(B) 25 cm</p><p>(C) 2 m</p><p>(D) 0.5 cm</p>
<p>Ans: A</p>
<p>2. Light travels fastest in \\(\\text{vacuum}\\) or</p>
<p>(1) glass (2) water (3) vacuum (4) diamond</p>
<p>3. A question copied twice</p>
<p>4. A question copied twice</p>
<script>alert(1)</script>
</div></body></html>`;

describe('reference import parsing', () => {
  it('reads Mathpix HTML: TeX from MathML, pictures, options and answers', () => {
    const rows = refRows(paperHtmlText(MATHPIX_HTML));
    expect(rows).toHaveLength(4);
    const [first, second, third, fourth] = rows;
    expect(first?.row).toMatchObject({
      questionText: 'A lens has power $P = 2\\,\\text{D}$ . Its focal length is',
      options: ['50 cm', '25 cm', '2 m', '0.5 cm'],
      correctIndex: 0,
      imageUrl: 'https://cdn.mathpix.com/cropped/lens.jpg?height=100',
      sourceNumber: '1',
    });
    expect(first?.flags).toEqual(['image']);
    expect(second?.row?.questionText).toBe('Light travels fastest in $\\text{vacuum}$ or');
    expect(second?.row?.options).toEqual(['glass', 'water', 'vacuum', 'diamond']);
    expect(second?.flags).toEqual(['no_answer']);
    expect(third?.flags).toEqual(['few_options', 'no_answer']);
    expect(third?.row).not.toBeNull();
    expect(fourth?.flags).toContain('duplicate_file');
    expect(fourth?.row).toBeNull();
    expect(JSON.stringify(rows)).not.toContain('alert');
  });

  it('reads Mathpix Markdown and MathJax script tags', () => {
    const md = markdownText(
      '1. Find \\(x\\) if \\[x^2 = 4\\]\n![](https://cdn.mathpix.com/a.png)\n(A) 2\n(B) 3\nAnswer: (A)',
    );
    const [row] = refRows(md);
    expect(row?.row).toMatchObject({
      questionText: 'Find $x$ if $$x^2 = 4$$',
      options: ['2', '3'],
      correctIndex: 0,
      imageUrl: 'https://cdn.mathpix.com/a.png',
    });
    expect(
      paperHtmlText(
        '<p>Area <script type="math/tex">\\pi r^2</script> and data: <img src="data:image/png;base64,AAAA"></p>',
      ),
    ).toBe('Area $\\pi r^2$ and data:');
  });

  it('guesses the exam and year from the file name', () => {
    expect(paperFromName('NEET_2021_Physics.html')).toEqual({ exam: 'NEET', year: 2021 });
    expect(paperFromName('paper.md')).toEqual({ exam: '', year: null });
  });
});
