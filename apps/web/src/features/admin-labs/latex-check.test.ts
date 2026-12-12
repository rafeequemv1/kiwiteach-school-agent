import { describe, expect, it } from 'vitest';
import { latexProblems } from './latex-check';

describe('latexProblems', () => {
  it('passes text that renders', () => {
    expect(latexProblems('$\\frac{1}{2}mv^2$ and \\ce{H2O}')).toEqual([]);
    expect(latexProblems('')).toEqual([]);
  });

  it('reports parse errors, unknown commands and stray dollars', () => {
    expect(latexProblems('$x^{2$')).toEqual([
      { kind: 'katex', detail: "Expected '}', got 'EOF' at end of input: x^{2" },
    ]);
    expect(latexProblems('$\\badcommand{x}$')).toEqual([{ kind: 'raw', detail: '\\badcommand' }]);
    expect(latexProblems('costs $5')).toEqual([{ kind: 'dollar', detail: '$' }]);
  });
});
