import type { PrintQuestion } from '@kiwiteach/shared';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PaperQuestionView, type WrittenMarks } from '../../class-tests/print/paper-question';
import { type Block, type Pages, paginate } from './paginate';
import { PaperRich } from './paper-rich';
import { contentMm, Frame, type PageKind, textStyle, type WrittenDoc } from './written-frame';

/**
 * A written paper in real A4 pages, paginated as the old paper preview did:
 * every block (section heading, question with its answer lines, marking
 * point) is measured in a hidden copy at full size, then packed into pages
 * under each page's header. The preview and the printed copy draw the same
 * pages, so the PDF breaks where the preview does.
 */

export interface WrittenBody {
  questions: PrintQuestion[];
  marks: (id: string) => WrittenMarks;
  scheme: boolean;
}

type Item = { kind: 'heading'; text: string } | { kind: 'item'; q: PrintQuestion; n: number };

/** Section headings and questions in order (the marking scheme uses the same list). */
export function items(questions: readonly PrintQuestion[]): Item[] {
  const out: Item[] = [];
  let section: string | null = null;
  questions.forEach((q, i) => {
    const title = q.chapterName ?? '';
    if (title !== section) {
      section = title;
      if (title) out.push({ kind: 'heading', text: title });
    }
    out.push({ kind: 'item', q, n: i + 1 });
  });
  return out;
}

interface Measured {
  capFirst: number;
  capRest: number;
  capScheme: number;
  paper: number[];
  scheme: number[];
}

const SCHEME_COLUMNS = 2;
const SCHEME_GAP_MM = 5;
/** Room kept under the last block, against rounding between screen and print. */
const SAFETY_PX = 3;

const same = (a: Measured | null, b: Measured) => JSON.stringify(a) === JSON.stringify(b);

/** Measures the blocks and the room on each kind of page; packs them into pages. */
export function useWrittenPages(doc: WrittenDoc, body: WrittenBody) {
  const list = items(body.questions);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [fonts, setFonts] = useState(0);
  const refs = {
    first: useRef<HTMLDivElement>(null),
    rest: useRef<HTMLDivElement>(null),
    scheme: useRef<HTMLDivElement>(null),
    paper: useRef<HTMLDivElement>(null),
    schemeBlocks: useRef<HTMLDivElement>(null),
  };
  // Web fonts and KaTeX fonts change line breaks once they load.
  useEffect(() => {
    let live = true;
    void document.fonts?.ready.then(() => live && setFonts((n) => n + 1));
    return () => {
      live = false;
    };
  }, []);
  useLayoutEffect(() => {
    const heights = (el: HTMLDivElement | null) =>
      el ? [...el.children].map((c) => c.getBoundingClientRect().height) : [];
    const cap = (el: HTMLDivElement | null) => (el ? el.clientHeight - SAFETY_PX : 0);
    const next: Measured = {
      capFirst: cap(refs.first.current),
      capRest: cap(refs.rest.current),
      capScheme: cap(refs.scheme.current),
      paper: heights(refs.paper.current),
      scheme: heights(refs.schemeBlocks.current),
    };
    if (!same(measured, next)) setMeasured(next);
  });
  void fonts;

  const blocks = (h: number[]): Block[] =>
    list.map((it, i) => ({ height: h[i] ?? 0, keepWithNext: it.kind === 'heading' }));
  const all: Pages = [[list.map((_, i) => i)]];
  const paperPages =
    measured && measured.paper.length === list.length
      ? paginate(blocks(measured.paper), measured.capFirst, measured.capRest)
      : all;
  const schemePages =
    measured && measured.scheme.length === list.length
      ? paginate(blocks(measured.scheme), measured.capScheme, measured.capScheme, SCHEME_COLUMNS)
      : all;

  const draw = (kind: PageKind, i: number) => {
    const it = list[i];
    if (!it) return null;
    if (it.kind === 'heading') return <Heading key={`h${i}`} text={it.text} kind={kind} />;
    return kind === 'paper' ? (
      <PaperQuestionView
        key={it.q.id}
        question={it.q}
        number={it.n}
        layout={doc.layout}
        written={body.marks(it.q.id)}
        text={(s) => <PaperRich text={s} />}
      />
    ) : (
      <SchemeRow key={it.q.id} q={it.q} n={it.n} marks={body.marks(it.q.id).marks} />
    );
  };
  const wrap = (kind: PageKind, i: number) => (
    <div key={i} className="flow-root">
      {draw(kind, i)}
    </div>
  );

  const pages = (
    <>
      {paperPages.map((cols, p) => (
        <Frame
          key={`p${p}`}
          doc={doc}
          kind="paper"
          first={p === 0}
          number={p + 1}
          total={paperPages.length}
        >
          {cols[0]?.map((i) => wrap('paper', i))}
        </Frame>
      ))}
      {body.scheme &&
        schemePages.map((cols, p) => (
          <Frame
            key={`s${p}`}
            doc={doc}
            kind="scheme"
            first={p === 0}
            number={p + 1}
            total={schemePages.length}
          >
            <SchemeColumns>
              {Array.from({ length: SCHEME_COLUMNS }, (_, c) => (
                <div key={c} className="min-w-0">
                  {cols[c]?.map((i) => wrap('scheme', i))}
                </div>
              ))}
            </SchemeColumns>
          </Frame>
        ))}
    </>
  );

  const width = contentMm(doc.layout);
  const measure = (
    <div aria-hidden="true" className="written-measure">
      <Frame doc={doc} kind="paper" first number={1} total={1} bodyRef={refs.first}>
        {null}
      </Frame>
      <Frame doc={doc} kind="paper" first={false} number={1} total={1} bodyRef={refs.rest}>
        {null}
      </Frame>
      <Frame doc={doc} kind="scheme" first number={1} total={1} bodyRef={refs.scheme}>
        {null}
      </Frame>
      <div className="paper" style={{ ...textStyle(doc.layout), width: `${width}mm` }}>
        <div ref={refs.paper}>{list.map((_, i) => wrap('paper', i))}</div>
        <div
          ref={refs.schemeBlocks}
          style={{ width: `calc((${width}mm - ${SCHEME_GAP_MM}mm) / ${SCHEME_COLUMNS})` }}
        >
          {list.map((_, i) => wrap('scheme', i))}
        </div>
      </div>
    </div>
  );
  return { pages, measure, count: paperPages.length + (body.scheme ? schemePages.length : 0) };
}

function Heading({ text, kind }: { text: string; kind: PageKind }) {
  return kind === 'paper' ? (
    <h2 className="mb-[0.5em] border-black border-y-[0.5pt] py-[0.15em] text-center font-bold uppercase tracking-wide">
      {text}
    </h2>
  ) : (
    <h3 className="mt-[0.3em] mb-[0.2em] border-black border-y py-[0.1em] text-center font-black text-[0.7em] uppercase tracking-[0.16em]">
      {text}
    </h3>
  );
}

/** Two columns with a rule between them, as the old answer key with explanations. */
function SchemeColumns({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative grid grid-cols-2 items-start"
      style={{ columnGap: `${SCHEME_GAP_MM}mm` }}
    >
      <div aria-hidden="true" className="absolute inset-y-0 left-1/2 w-[0.5pt] bg-black" />
      {children}
    </div>
  );
}

/** One marking-scheme entry: number and marks, then the points marks are given for. */
function SchemeRow({ q, n, marks }: { q: PrintQuestion; n: number; marks: number | null }) {
  return (
    <div className="border-black/10 border-b py-[0.35em] leading-snug">
      <div className="flex items-baseline gap-2 text-[0.85em]">
        <span className="w-[1.8em] shrink-0 text-right font-black tabular-nums opacity-70">
          {n}.
        </span>
        {marks !== null && <span className="font-bold">[{marks}]</span>}
      </div>
      <div className="mt-[0.15em] ml-[2.3em] font-medium text-[0.8em]">
        <PaperRich text={q.explanation || '—'} />
      </div>
    </div>
  );
}
