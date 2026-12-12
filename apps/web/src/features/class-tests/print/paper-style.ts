import type { PaperLayout } from '@kiwiteach/shared';
import { type CSSProperties, useEffect } from 'react';

/**
 * How a layout looks: the old app's paper fonts and the printed page. The
 * page size, margins, footer and page numbers are CSS @page rules, added as a
 * constructed style sheet (the app's security policy allows no <style> tags).
 */

export const FONT_STACKS: Record<PaperLayout['font'], string> = {
  times: "'Times New Roman', Times, serif",
  helvetica: 'Helvetica, Arial, sans-serif',
  // KaTeX ships Computer Modern as KaTeX_Main with the maths fonts the app already loads.
  'computer-modern': "'CMU Serif', 'Computer Modern Roman', KaTeX_Main, serif",
  georgia: 'Georgia, serif',
  lato: "Lato, 'Helvetica Neue', Arial, sans-serif",
};

/** Sheet size in millimetres. */
export const PAPER_MM: Record<PaperLayout['paperSize'], { w: number; h: number }> = {
  a4: { w: 210, h: 297 },
  letter: { w: 215.9, h: 279.4 },
};

/** Paper text and spacing, from the layout. */
export function paperTextStyle(layout: PaperLayout): CSSProperties {
  return {
    fontFamily: FONT_STACKS[layout.font],
    fontSize: `${layout.fontSize}pt`,
    lineHeight: layout.lineHeight,
  };
}

/** A sheet on screen: the page's size, with its margins as padding (paper.css; none in print). */
export function sheetStyle(layout: PaperLayout): CSSProperties {
  const size = PAPER_MM[layout.paperSize];
  return {
    ...paperTextStyle(layout),
    '--sheet-w': `${size.w}mm`,
    '--sheet-h': `${size.h}mm`,
    '--sheet-pad': `${layout.marginY}mm ${layout.marginX}mm`,
    // The text area of one page: the sheet less its top and bottom margins (paper-pages.tsx).
    '--sheet-body-h': `${size.h - 2 * layout.marginY}mm`,
  } as CSSProperties;
}

/** A CSS string literal: quotes and backslashes escaped, no control characters. */
export function cssString(text: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: removing them is the point.
  const clean = text.replace(/[\u0000-\u001f\u007f]/g, ' ');
  return `"${clean.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** The OMR sheet's frame (184 x 252 mm) fits A4 and Letter inside these margins, whatever the paper's. */
export const OMR_MARGIN = '10mm 12mm';

/** Footer text on each kind of page: the paper, the answer key, the OMR sheet ('' for none). */
export interface PageFooters {
  paper: string;
  key: string;
  omr: string;
}

/**
 * The paper's pages, with the footer on the left and page numbers on the
 * right. The answer key and OMR sheet are named pages with their own footer.
 */
export function pageCss(layout: PaperLayout, footers: PageFooters, pageLabel: string): string {
  const font = `font-family: ${FONT_STACKS[layout.font]}; font-size: 8pt; color: #3f3f46;`;
  const numbers = layout.pageNumbers
    ? `@bottom-right { content: ${cssString(pageLabel)} " " counter(page) " / " counter(pages); ${font} }`
    : '';
  const page = (
    name: string,
    footer: string,
    margin = `${layout.marginY}mm ${layout.marginX}mm`,
  ) => `@page${name} {
    size: ${layout.paperSize === 'a4' ? 'A4' : 'letter'};
    margin: ${margin};
    ${numbers}
    ${footer ? `@bottom-left { content: ${cssString(footer)}; ${font} }` : ''}
  }`;
  return `@media print {
  ${page('', footers.paper)}
  ${page(' answer-key', footers.key)}
  ${page(' omr', footers.omr, OMR_MARGIN)}
}`;
}

/** Puts the page rules on the document while the paper is open. */
export function usePageRules(css: string) {
  useEffect(() => {
    if (typeof CSSStyleSheet === 'undefined' || !('adoptedStyleSheets' in document)) return;
    const sheet = new CSSStyleSheet();
    try {
      sheet.replaceSync(css);
    } catch {
      return;
    }
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
    };
  }, [css]);
}

/** Prints once fonts and every picture on the paper have loaded, so nothing prints blank. */
export async function printWhenReady(root: HTMLElement | null) {
  const images = root ? [...root.querySelectorAll('img')] : [];
  await Promise.race([
    Promise.all([
      document.fonts?.ready,
      ...images.map((img) =>
        img.complete
          ? null
          : new Promise((done) => {
              img.addEventListener('load', done);
              img.addEventListener('error', done);
            }),
      ),
    ]),
    new Promise((done) => setTimeout(done, 8000)),
  ]);
  window.print();
}
