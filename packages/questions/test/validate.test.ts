import { describe, expect, it } from 'vitest';
import {
  mathErrors,
  normalizeQuestionText,
  readableText,
  UNICODE_MATH,
} from '../src/latexValidate';

describe('stored question text checks', () => {
  it('accepts maths, display maths and chemistry that render', () => {
    expect(mathErrors('A body of $m = 2\\,\\text{kg}$ moves at $v = \\frac{d}{t}$.')).toEqual([]);
    expect(mathErrors('$$E = mc^2$$')).toEqual([]);
    expect(mathErrors('Balance $\\ce{2H2 + O2 -> 2H2O}$ and \\ce{Fe^{3+}}')).toEqual([]);
    expect(mathErrors('Plain text costs \\$5 and 1.5 m² of 10⁵ Pa at 25 °C')).toEqual([]);
  });

  it('reports math that KaTeX cannot render, and unclosed delimiters', () => {
    expect(mathErrors('Find $\\frac{1}{$')).not.toEqual([]);
    expect(mathErrors('Find $x^{2$ now')).not.toEqual([]);
    expect(mathErrors('$$x + 1')).toEqual(['"$$" is never closed']);
  });

  it('normalises line endings and the renderer typos', () => {
    expect(normalizeQuestionText('  a\r\nb \\text{\\times} c ')).toBe('a\nb \\times c');
  });

  it('reads like the rendered text, for search and duplicate hashes', () => {
    expect(readableText('Mass of $\\ce{H2O}$ is $18\\,\\text{kg}$')).toBe('Mass of H2O is 18 kg');
    expect(readableText('H₂O and m² and $x_{1}^{2}$')).toBe('H2O and m2 and x1 2');
    expect(readableText('$\\frac{a}{b}$')).toBe('a / b');
  });

  it('spots Unicode maths that could be LaTeX', () => {
    expect(UNICODE_MATH.test('area 4 m²')).toBe(true);
    expect(UNICODE_MATH.test('area $4\\,m^2$')).toBe(false);
  });
});
