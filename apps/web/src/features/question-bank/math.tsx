import { parsePseudoLatexAndMath } from '@kiwiteach/questions/latex';
import { useMemo } from 'react';

/**
 * Question text in the old app's LaTeX shorthand, rendered with KaTeX. The
 * renderer escapes the text and emits only KaTeX markup, so the HTML is safe
 * to insert (the same renderer the public site uses for mock tests).
 */
export function MathText({ text, className = '' }: { text: string; className?: string }) {
  const html = useMemo(() => parsePseudoLatexAndMath(text), [text]);
  return (
    <span
      className={`math-content ${className}`}
      // Escaped KaTeX output, see above.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** The same, for HTML built from already-rendered parts (matching table cells). */
export function renderMath(text: string): string {
  return parsePseudoLatexAndMath(text);
}
