import type { ReactNode } from 'react';
import { MathText } from '../question-bank/math';
import type { Inline } from './markdown';

/** Inline Markdown as React elements: maths through KaTeX (escaped), [Cn] as citation chips. */
export function Inlines({ items }: { items: Inline[] }) {
  return items.map((item, i) => <InlineView key={i} item={item} />);
}

function InlineView({ item }: { item: Inline }): ReactNode {
  switch (item.kind) {
    case 'text':
      return item.text;
    case 'math':
      return <MathText text={item.text} />;
    case 'code':
      return (
        <code className="rounded bg-kiwi-hover px-1 py-0.5 font-mono text-[0.9em]">
          {item.text}
        </code>
      );
    case 'strong':
      return (
        <strong className="font-semibold">
          <Inlines items={item.children} />
        </strong>
      );
    case 'em':
      return (
        <em>
          <Inlines items={item.children} />
        </em>
      );
    case 'cite':
      return (
        <sup
          title={`Chapter passage ${item.n}`}
          className="mx-0.5 rounded bg-brand-500/15 px-1 font-medium text-[10px] text-brand-700 dark:text-brand-500"
        >
          C{item.n}
        </sup>
      );
  }
}
