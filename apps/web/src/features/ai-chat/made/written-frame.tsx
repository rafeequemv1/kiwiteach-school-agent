import type { PaperBranding, PaperLayout } from '@kiwiteach/shared';
import type { CSSProperties, ReactNode, Ref } from 'react';
import { t } from '../../../i18n';
import { FONT_STACKS, PAPER_MM } from '../../class-tests/print/paper-style';
import './written.css';

/**
 * One A4 page of a written paper, laid out as the old paper preview's
 * question page (ResultScreen buildPrintablePageInner): the school's name
 * and logo on a ruled strip at the top of every page, the questions, and a
 * footer rule with the footer text and "Page n / N" at the bottom.
 */

/** The old page's top and bottom padding, as parts of the layout's margin. */
const TOP = 0.35;
const BOTTOM = 0.4;

export interface WrittenDoc {
  layout: PaperLayout;
  branding: PaperBranding;
  schoolName: string;
  logo: string | null;
  title: string;
  subject: string;
  /** Lines of the boxed instructions on the first page; none when empty. */
  instructions: string[];
}

export type PageKind = 'paper' | 'scheme';

export function textStyle(layout: PaperLayout): CSSProperties {
  return {
    fontFamily: FONT_STACKS[layout.font],
    fontSize: `${layout.fontSize}pt`,
    lineHeight: layout.lineHeight,
  };
}

/** Width of the page's text, in millimetres. */
export const contentMm = (layout: PaperLayout) => PAPER_MM[layout.paperSize].w - 2 * layout.marginX;

export function Frame({
  doc,
  kind,
  first,
  number,
  total,
  bodyRef,
  children,
}: {
  doc: WrittenDoc;
  kind: PageKind;
  first: boolean;
  /** 1-based page number within its kind, as the old paper and answer key numbered them. */
  number: number;
  total: number;
  bodyRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  const { layout, branding } = doc;
  const size = PAPER_MM[layout.paperSize];
  const brand = kind === 'paper' ? branding.onTest : branding.onKey;
  const label =
    kind === 'paper'
      ? t('skills.pageOf', { n: number, total })
      : t('skills.schemePageOf', { n: number, total });
  return (
    <section
      aria-label={label}
      className="written-page paper relative flex flex-col overflow-hidden bg-white text-black"
      style={
        {
          ...textStyle(layout),
          '--page-w': `${size.w}mm`,
          '--page-h': `${size.h}mm`,
        } as CSSProperties
      }
    >
      {brand && branding.watermark && doc.logo && (
        <div className="paper-watermark" aria-hidden="true">
          <img src={doc.logo} alt="" />
        </div>
      )}
      <div
        className="relative z-10 flex min-h-0 flex-1 flex-col"
        style={{
          padding: `${layout.marginY * TOP}mm ${layout.marginX}mm ${layout.marginY * BOTTOM}mm`,
        }}
      >
        {kind === 'paper' ? (
          <BrandStrip doc={doc} logo={brand} />
        ) : (
          <SchemeHeader doc={doc} logo={brand} />
        )}
        {first && kind === 'paper' && <TitleBlock doc={doc} />}
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-hidden">
          {children}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="absolute bottom-[6.4mm] h-[0.5pt] bg-black"
        style={{ left: `${layout.marginX}mm`, right: `${layout.marginX}mm` }}
      />
      <footer
        className="flex h-[6.4mm] shrink-0 items-center justify-between gap-3 leading-none"
        style={{ padding: `0 ${layout.marginX}mm` }}
      >
        <span className="min-w-0 flex-1 truncate text-[5.5pt] opacity-60">
          {brand ? branding.footerText : ''}
        </span>
        {layout.pageNumbers && (
          <span className="font-semibold text-[6pt] tabular-nums">
            {t('skills.pageNumber', { n: number, total })}
          </span>
        )}
      </footer>
    </section>
  );
}

/** The old question page's top strip: school name left, logo right, then a rule. */
function BrandStrip({ doc, logo }: { doc: WrittenDoc; logo: boolean }) {
  return (
    <div className="shrink-0">
      <div className="mb-0.5 flex min-h-[6mm] items-center justify-between gap-2 px-0.5">
        <span className="max-w-[65%] truncate font-black text-[8pt] uppercase leading-none tracking-wide">
          {doc.schoolName}
        </span>
        {logo && doc.logo ? (
          <img
            src={doc.logo}
            alt=""
            className="h-7 max-h-[8mm] w-auto max-w-[34mm] object-contain object-right p-[0.5mm]"
          />
        ) : (
          <span aria-hidden="true" />
        )}
      </div>
      <div className="mb-2 h-[0.5pt] w-full bg-black" />
    </div>
  );
}

/** The paper's name and its class, subject, time and marks, above the first question. */
function TitleBlock({ doc }: { doc: WrittenDoc }) {
  const { layout } = doc;
  const details = [
    layout.className && t('paper.class', { value: layout.className }),
    doc.subject && t('skills.subject', { value: doc.subject }),
    layout.date && t('paper.date', { value: layout.date }),
    layout.duration && t('paper.duration', { value: layout.duration }),
    layout.maxMarks && t('paper.maxMarks', { value: layout.maxMarks }),
  ].filter(Boolean) as string[];
  return (
    <div className="mb-[0.6em] shrink-0">
      <h1 className="text-center font-bold text-[1.2em] leading-tight">{doc.title}</h1>
      {details.length > 0 && (
        <p className="mt-[0.3em] flex flex-wrap justify-between gap-x-4 border-black border-y-[0.5pt] py-[0.15em] font-semibold text-[0.9em]">
          {details.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </p>
      )}
      {doc.instructions.length > 0 && (
        <div className="mt-[0.6em] border border-black px-2 py-1.5">
          <p className="mb-1 font-bold text-[0.75em] uppercase tracking-[0.12em]">
            {t('skills.instructionsTitle')}
          </p>
          <ol className="list-decimal space-y-0.5 pl-3.5 font-medium text-[0.7em] leading-snug">
            {doc.instructions.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

/** The old answer key page's header: what it is, the paper's name, and how many questions. */
function SchemeHeader({ doc, logo }: { doc: WrittenDoc; logo: boolean }) {
  return (
    <div className="mb-1.5 flex shrink-0 items-end justify-between gap-4 border-black border-b pb-1">
      <div className="flex min-w-0 items-center gap-2">
        {logo && doc.logo && (
          <img src={doc.logo} alt="" className="h-[9mm] w-[9mm] object-contain" />
        )}
        <div className="min-w-0">
          <p className="font-black text-[7pt] uppercase tracking-[0.18em] opacity-60">
            {t('skills.schemeTitle')}
          </p>
          <h2 className="mt-0.5 truncate font-black text-[10pt] leading-tight">{doc.title}</h2>
        </div>
      </div>
      <p className="shrink-0 text-right font-bold text-[6.5pt] uppercase tracking-wide opacity-60">
        {doc.schoolName}
      </p>
    </div>
  );
}
