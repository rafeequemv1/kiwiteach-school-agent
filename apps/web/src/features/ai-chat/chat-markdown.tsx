import { Fragment, memo, type ReactNode, useMemo } from 'react';
import { MathText } from '../question-bank/math';
import { Made } from './made/made-card';
import { madeKindOf } from './made/made-kinds';
import { type Block, type Inline, parseBlocks, parseInline } from './markdown';

/** A chat answer: Markdown as React elements, maths through KaTeX, [Cn] as citation chips. */
export function ChatMarkdown({ text }: { text: string }) {
  const blocks = useMemo(() => parseBlocks(text), [text]);
  return (
    <div className="grid min-w-0 gap-2.5 leading-relaxed">
      {blocks.map((b, i) => (
        <BlockView key={`${b.kind}-${i}`} block={b} />
      ))}
    </div>
  );
}

const HEADING_CLASS = { 1: 'text-lg', 2: 'text-base', 3: 'text-[15px]' } as const;

/**
 * While an answer streams, its text is parsed again on every token, but only the
 * last block changes: blocks with the same content skip rendering (and KaTeX).
 */
const BlockView = memo(
  function BlockView({ block }: { block: Block }): ReactNode {
    return renderBlock(block);
  },
  (a, b) => a.block === b.block || JSON.stringify(a.block) === JSON.stringify(b.block),
);

function renderBlock(b: Block): ReactNode {
  switch (b.kind) {
    case 'heading': {
      const cls = `mt-1 font-semibold ${HEADING_CLASS[b.level]}`;
      const body = <Lines text={b.text} />;
      if (b.level === 1) return <h2 className={cls}>{body}</h2>;
      if (b.level === 2) return <h3 className={cls}>{body}</h3>;
      return <h4 className={cls}>{body}</h4>;
    }
    case 'paragraph':
      return (
        <p>
          <Lines text={b.text} />
        </p>
      );
    case 'list': {
      const items = b.items.map((item, j) => (
        <li key={j} className="pl-1">
          <Lines text={item} />
        </li>
      ));
      return b.ordered ? (
        <ol start={b.start} className="grid list-decimal gap-1 pl-6">
          {items}
        </ol>
      ) : (
        <ul className="grid list-disc gap-1 pl-6">{items}</ul>
      );
    }
    case 'code': {
      const made = madeKindOf(b.lang);
      if (made) return <Made kind={made} source={b.text} />;
      return (
        <pre className="overflow-x-auto rounded-lg bg-kiwi-hover p-3 font-mono text-[13px] leading-snug">
          {b.text}
        </pre>
      );
    }
    case 'math':
      return (
        <div className="overflow-x-auto py-1 text-center">
          <MathText text={`$$${b.text}$$`} />
        </div>
      );
    case 'quote':
      return (
        <blockquote className="border-kiwi-border-strong border-l-4 pl-3 text-kiwi-text-2">
          <Lines text={b.text} />
        </blockquote>
      );
    case 'table':
      return (
        <div className="overflow-x-auto rounded-lg border border-kiwi-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-kiwi-hover">
              <tr>
                {b.header.map((h, j) => (
                  <th key={j} className="px-3 py-2 font-semibold">
                    <Inlines items={parseInline(h)} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r} className="border-kiwi-border border-t align-top">
                  {row.map((cell, j) => (
                    <td key={j} className="px-3 py-2">
                      <Inlines items={parseInline(cell)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'rule':
      return <hr className="border-kiwi-border" />;
  }
}

function Lines({ text }: { text: string }) {
  const lines = useMemo(() => text.split('\n').map((line) => parseInline(line)), [text]);
  return lines.map((items, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      <Inlines items={items} />
    </Fragment>
  ));
}

function Inlines({ items }: { items: Inline[] }) {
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
