import { useMemo } from 'react';
import { Inlines } from '../inline-view';
import { parseInline } from '../markdown';
import { stripLinks } from './clean-text';

/**
 * A line of text in something the assistant made (a slide, a card, a plan, a
 * paper): bold and italics, maths only where it is marked ($…$, \(…\),
 * \ce{…} or a LaTeX command) and KaTeX-rendered, and no outside pictures or
 * web addresses. Unlike the question bank's renderer it never guesses that
 * "a_b" is maths, so a name or address with underscores stays plain text.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const items = useMemo(() => parseInline(stripLinks(text)), [text]);
  return (
    <span className={className}>
      <Inlines items={items} />
    </span>
  );
}
