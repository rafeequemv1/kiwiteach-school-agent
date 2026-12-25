import type { PrintQuestion } from '@kiwiteach/shared';
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { type Block, type Pages, paginate } from '../../ai-chat/made/paginate';
import { sections } from './paper-model';
import { PaperQuestionView } from './paper-question';
import { PaperHeader, Sheet, type SheetContext } from './paper-sheets';
import { PAPER_MM, paperTextStyle } from './paper-style';

/**
 * The question paper in fixed pages, as the old paper preview drew it: the
 * header on the first page, then the questions filling the left column and
 * then the right one on each page, with a rule down the middle (the old
 * layout_config columnCount 2; one column when the layout says so). Every
 * block is measured in a hidden copy at its column's width and packed into
 * pages, so the screen shows the pages the printer prints.
 */

/** The old paper's gap between columns (3 mm) plus each column's 1 mm padding. */
export const COLUMN_GAP_MM = 5;
const PX_PER_MM = 96 / 25.4;
/** Room kept under the last block: rounding, and the hair the printed page is shorter. */
const SAFETY_PX = 3 + PX_PER_MM;

type Item =
  | { kind: 'heading'; text: string }
  | { kind: 'question'; q: SheetContext['set']['questions'][number]; n: number };

function itemsOf(ctx: SheetContext): Item[] {
  const out: Item[] = [];
  for (const section of sections(ctx.set, ctx.layout)) {
    if (section.title) out.push({ kind: 'heading', text: section.title });
    section.questions.forEach((q, i) => {
      out.push({ kind: 'question', q, n: section.start + i });
    });
  }
  return out;
}

interface Measured {
  header: number;
  body: number;
  blocks: number[];
}

const same = (a: Measured | null, b: Measured) => JSON.stringify(a) === JSON.stringify(b);

export function QuestionPages({
  ctx,
  fixed,
  onPages,
  wrap,
}: {
  ctx: SheetContext;
  /** Pages already measured on screen: drawn as they are, nothing measured (a print copy). */
  fixed?: Pages;
  /** Told the pages whenever they change, so a print copy can draw the same ones. */
  onPages?: (pages: Pages) => void;
  /** Puts tools around a question on screen; the measured copy goes without. */
  wrap?: (question: PrintQuestion, number: number, paper: ReactNode) => ReactNode;
}) {
  const { layout } = ctx;
  const columns = layout.columns;
  const list = itemsOf(ctx);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [fonts, setFonts] = useState(0);
  const header = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const blocks = useRef<HTMLDivElement>(null);
  // Web fonts and KaTeX fonts change line breaks once they load.
  useEffect(() => {
    let live = true;
    void document.fonts?.ready.then(() => live && setFonts((n) => n + 1));
    return () => {
      live = false;
    };
  }, []);
  useLayoutEffect(() => {
    const next: Measured = {
      header: header.current?.getBoundingClientRect().height ?? 0,
      body: body.current?.getBoundingClientRect().height ?? 0,
      blocks: blocks.current
        ? [...blocks.current.children].map((c) => c.getBoundingClientRect().height)
        : [],
    };
    if (!same(measured, next)) setMeasured(next);
  });
  void fonts;

  const showLogo = ctx.branding.onTest && !layout.coverPage;
  const sized: Block[] = list.map((it, i) => ({
    height: measured?.blocks[i] ?? 0,
    keepWithNext: it.kind === 'heading',
  }));
  const pages =
    fixed ??
    (measured && measured.blocks.length === list.length && measured.body > 0
      ? paginate(
          sized,
          measured.body - measured.header - SAFETY_PX,
          measured.body - SAFETY_PX,
          columns,
        )
      : [[list.map((_, i) => i)]]);
  const pagesKey = JSON.stringify(pages);
  useEffect(() => {
    if (!fixed) onPages?.(JSON.parse(pagesKey) as Pages);
  }, [pagesKey]);

  const draw = (i: number, edit?: typeof wrap) => {
    const it = list[i];
    if (!it) return null;
    const question = it.kind === 'question' && (
      <PaperQuestionView question={it.q} number={it.n} layout={layout} meta={ctx.meta[it.q.id]} />
    );
    return (
      <div key={i} className="flow-root">
        {it.kind === 'heading' ? (
          <h2 className="mb-[0.5em] border-black border-y-[0.5pt] py-[0.15em] text-center font-bold uppercase tracking-wide">
            {it.text}
          </h2>
        ) : (
          (edit?.(it.q, it.n, question) ?? question)
        )}
      </div>
    );
  };
  const content = PAPER_MM[layout.paperSize].w - 2 * layout.marginX;
  const columnWidth = (content - COLUMN_GAP_MM * (columns - 1)) / columns;

  return (
    <>
      {pages.map((cols, p) => (
        <Sheet
          key={p}
          ctx={ctx}
          kind="paper-page"
          label={`${t('paper.questionPaper')} ${p + 1}`}
          watermark={ctx.branding.onTest}
        >
          <div className="paper-page-body">
            {p === 0 && <PaperHeader ctx={ctx} showLogo={showLogo} />}
            <div
              className="paper-page-columns relative"
              style={{
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                columnGap: `${COLUMN_GAP_MM}mm`,
                height: '100%',
              }}
            >
              {columns === 2 && <div aria-hidden="true" className="paper-page-rule" />}
              {Array.from({ length: columns }, (_, c) => (
                <div key={c} className="relative z-10 min-w-0">
                  {cols[c]?.map((i) => draw(i, wrap))}
                </div>
              ))}
            </div>
          </div>
        </Sheet>
      ))}
      {!fixed && (
        <div aria-hidden="true" className="paper-measure">
          <Sheet ctx={ctx} kind="paper-page" label="" watermark={false}>
            <div ref={body} className="paper-page-body">
              <div ref={header} className="flow-root">
                <PaperHeader ctx={ctx} showLogo={showLogo} />
              </div>
            </div>
          </Sheet>
          <div className="paper" style={{ ...paperTextStyle(layout), width: `${columnWidth}mm` }}>
            <div ref={blocks}>
              {list.map((_, i) => (
                <Fragment key={i}>{draw(i)}</Fragment>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
