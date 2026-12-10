/**
 * Downloads for the free tools: PDF (jsPDF, A4), Word (.doc), CSV, plain text, print.
 * Everything runs in the browser; nothing is uploaded.
 */

import type { jsPDF as JsPdfType } from 'jspdf';
import {
  docTableToCsv,
  docToHtml,
  docToText,
  docToWordHtml,
  OPTION_LETTERS,
  type ToolBlock,
  type ToolDoc,
} from './toolDoc';

/** jsPDF's built-in fonts are Latin-1: swap common typographic characters so nothing prints as junk. */
export function pdfSafe(s: string): string {
  return String(s)
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    .replace(/×/g, 'x')
    .replace(/÷/g, '/')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/₹/g, 'Rs.')
    .replace(/[^\t\n\r\x20-\x7E\u00A0-\u00FF]/g, '?');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadWord(doc: ToolDoc): void {
  triggerDownload(
    new Blob(['﻿', docToWordHtml(doc)], { type: 'application/msword' }),
    `${doc.filename}.doc`,
  );
}

export function downloadText(doc: ToolDoc): void {
  triggerDownload(
    new Blob([docToText(doc)], { type: 'text/plain;charset=utf-8' }),
    `${doc.filename}.txt`,
  );
}

export function downloadCsv(doc: ToolDoc): boolean {
  const csv = docTableToCsv(doc);
  if (!csv) return false;
  triggerDownload(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }), `${doc.filename}.csv`);
  return true;
}

export async function copyDocText(doc: ToolDoc): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(docToText(doc));
    return true;
  } catch {
    return false;
  }
}

/** Print through a hidden iframe so only the document prints, not the page around it. */
export function printDoc(doc: ToolDoc): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const w = frame.contentWindow;
  if (!w) return;
  w.document.open();
  w.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${doc.filename}</title><style>body{font-family:Arial,sans-serif;font-size:11pt;line-height:1.4;margin:0}@page{size:A4;margin:16mm}</style></head><body>${docToHtml(doc)}</body></html>`,
  );
  w.document.close();
  setTimeout(() => {
    try {
      w.focus();
      w.print();
    } finally {
      setTimeout(() => frame.remove(), 1000);
    }
  }, 150);
}

/* ------------------------------------------------------------------ PDF ------------------------------------------------------------------ */

const PAGE_W = 210;
const PAGE_H = 297;
const M = 16; // margin, mm
const CW = PAGE_W - M * 2;

type Pdf = JsPdfType;

class Writer {
  y = M;
  constructor(private pdf: Pdf) {}

  ensure(h: number): void {
    if (this.y + h > PAGE_H - M) this.newPage();
  }

  newPage(): void {
    this.pdf.addPage();
    this.y = M;
  }

  text(
    str: string,
    opts: {
      size?: number;
      bold?: boolean;
      italic?: boolean;
      x?: number;
      width?: number;
      align?: 'left' | 'center' | 'right';
      gap?: number;
      color?: number;
    } = {},
  ): void {
    const size = opts.size ?? 11;
    const x = opts.x ?? M;
    const width = opts.width ?? CW - (x - M);
    this.pdf.setFont(
      'helvetica',
      opts.bold && opts.italic
        ? 'bolditalic'
        : opts.bold
          ? 'bold'
          : opts.italic
            ? 'italic'
            : 'normal',
    );
    this.pdf.setFontSize(size);
    this.pdf.setTextColor(opts.color ?? 20);
    const lineH = size * 0.42;
    const lines = this.pdf.splitTextToSize(pdfSafe(str), width) as string[];
    for (const line of lines) {
      this.ensure(lineH);
      const tx = opts.align === 'center' ? M + CW / 2 : opts.align === 'right' ? M + CW : x;
      this.pdf.text(line, tx, this.y + lineH * 0.8, { align: opts.align ?? 'left' });
      this.y += lineH;
    }
    this.y += opts.gap ?? 1.5;
  }

  rule(): void {
    this.pdf.setDrawColor(150);
    this.pdf.setLineWidth(0.2);
    this.pdf.line(M, this.y, M + CW, this.y);
    this.y += 2;
  }

  answerLine(x = M + 6): void {
    this.ensure(8);
    this.y += 6.5;
    this.pdf.setDrawColor(170);
    this.pdf.setLineWidth(0.2);
    this.pdf.line(x, this.y, M + CW, this.y);
    this.y += 1.5;
  }

  table(head: string[], rows: string[][], widths?: number[]): void {
    const n = head.length || rows[0]?.length || 0;
    if (!n) return;
    const hasHead = head.length > 0;
    const total = widths && widths.length === n ? widths.reduce((s, w) => s + w, 0) : n;
    const colW = Array.from(
      { length: n },
      (_, i) => (CW * (widths && widths.length === n ? widths[i] : 1)) / total,
    );
    const pad = 1.6;
    const size = n > 4 ? 8.5 : 9.5;
    const lineH = size * 0.42;
    const measure = (cells: string[], bold: boolean) => {
      this.pdf.setFont('helvetica', bold ? 'bold' : 'normal');
      this.pdf.setFontSize(size);
      const wrapped = cells.map(
        (c, i) => this.pdf.splitTextToSize(pdfSafe(c ?? ''), colW[i] - pad * 2) as string[],
      );
      const h = Math.max(...wrapped.map((w) => w.length)) * lineH + pad * 2;
      return { wrapped, h };
    };
    const drawRow = (cells: string[], bold: boolean, fill: boolean) => {
      const { wrapped, h } = measure(cells, bold);
      if (this.y + h > PAGE_H - M) {
        this.newPage();
        if (!bold && hasHead) drawRow(head, true, true);
      }
      let x = M;
      for (let i = 0; i < n; i += 1) {
        if (fill) {
          this.pdf.setFillColor(235, 236, 242);
          this.pdf.rect(x, this.y, colW[i], h, 'F');
        }
        this.pdf.setDrawColor(120);
        this.pdf.setLineWidth(0.2);
        this.pdf.rect(x, this.y, colW[i], h);
        this.pdf.setFont('helvetica', bold ? 'bold' : 'normal');
        this.pdf.setFontSize(size);
        this.pdf.setTextColor(20);
        wrapped[i].forEach((line, k) => {
          this.pdf.text(line, x + pad, this.y + pad + lineH * (k + 0.8));
        });
        x += colW[i];
      }
      this.y += h;
    };
    if (hasHead) drawRow(head, true, true);
    for (const r of rows) drawRow(r, false, false);
    this.y += 3;
  }

  grid(b: Extract<ToolBlock, { t: 'grid' }>): void {
    const rows = b.cells.length;
    const cols = Math.max(0, ...b.cells.map((r) => r.length));
    if (!rows || !cols) return;
    const cell = Math.min(b.cellMm ?? 14, CW / cols);
    const cellH = b.cellHmm ? (b.cellHmm * cell) / (b.cellMm ?? cell) : cell;
    const width = cell * cols;
    const x0 = M + (CW - width) / 2;
    if (b.caption) {
      this.ensure(cellH + 8);
      this.text(b.caption, { bold: true, size: 11, gap: 1 });
    }
    const size = b.fontPt ?? 12;
    for (let r = 0; r < rows; r += 1) {
      this.ensure(cellH);
      for (let c = 0; c < cols; c += 1) {
        const x = x0 + c * cell;
        if (b.dark?.[r]?.[c]) {
          this.pdf.setFillColor(34, 34, 34);
          this.pdf.rect(x, this.y, cell, cellH, 'F');
        } else if (b.shade?.[r]?.[c]) {
          this.pdf.setFillColor(232, 234, 243);
          this.pdf.rect(x, this.y, cell, cellH, 'F');
        }
        this.pdf.setDrawColor(70);
        this.pdf.setLineWidth(0.25);
        this.pdf.rect(x, this.y, cell, cellH);
        const corner = b.corner?.[r]?.[c];
        if (corner) {
          this.pdf.setFont('helvetica', 'normal');
          this.pdf.setFontSize(Math.max(5, Math.min(7, cell * 0.9)));
          this.pdf.setTextColor(40);
          this.pdf.text(pdfSafe(corner), x + 0.6, this.y + 2.4);
        }
        const label = b.cells[r]?.[c];
        if (label) {
          this.pdf.setFont('helvetica', b.shade?.[r]?.[c] ? 'bold' : 'normal');
          let fs = size;
          this.pdf.setFontSize(fs);
          const maxW = cell - 2;
          let lines = this.pdf.splitTextToSize(pdfSafe(label), maxW) as string[];
          while (
            (lines.length * fs * 0.42 > cellH - 2 ||
              lines.some((ln) => this.pdf.getTextWidth(ln) > maxW)) &&
            fs > 6
          ) {
            fs -= 1;
            this.pdf.setFontSize(fs);
            lines = this.pdf.splitTextToSize(pdfSafe(label), maxW) as string[];
          }
          this.pdf.setTextColor(20);
          const lh = fs * 0.42;
          const top = this.y + cellH / 2 - (lines.length * lh) / 2 + lh * 0.78;
          lines.forEach((ln, i) => {
            this.pdf.text(ln, x + cell / 2, top + i * lh, { align: 'center' });
          });
        }
      }
      this.y += cellH;
    }
    this.y += 4;
  }

  block(b: ToolBlock): void {
    switch (b.t) {
      case 'grid':
        this.grid(b);
        break;
      case 'title':
        this.text(b.text, { size: 17, bold: true, align: 'center', gap: 1 });
        break;
      case 'subtitle':
        this.text(b.text, { size: 10.5, align: 'center', gap: 3, color: 60 });
        break;
      case 'h':
        this.ensure(12);
        this.y += 2;
        this.text(b.text, { size: 12.5, bold: true, gap: 0.5 });
        this.rule();
        break;
      case 'p':
        this.text(b.text, { bold: b.bold, italic: b.italic });
        break;
      case 'note':
        this.text(b.text, { size: 9, color: 90 });
        break;
      case 'fields': {
        this.ensure(9);
        const per = CW / Math.max(1, b.items.length);
        b.items.forEach(([label, value], i) => {
          const x = M + per * i;
          this.pdf.setFont('helvetica', 'bold');
          this.pdf.setFontSize(10);
          this.pdf.setTextColor(20);
          const lbl = `${pdfSafe(label)}:`;
          this.pdf.text(lbl, x, this.y + 5);
          const lw = this.pdf.getTextWidth(lbl) + 1.5;
          if (value) {
            this.pdf.setFont('helvetica', 'normal');
            this.pdf.text(pdfSafe(value), x + lw, this.y + 5);
          } else {
            this.pdf.setDrawColor(120);
            this.pdf.line(x + lw, this.y + 5.6, x + per - 4, this.y + 5.6);
          }
        });
        this.y += 9;
        break;
      }
      case 'ul':
      case 'ol':
        b.items.forEach((item, i) => {
          const bullet = b.t === 'ol' ? `${i + 1}.` : '-';
          this.ensure(5);
          this.pdf.setFont('helvetica', 'normal');
          this.pdf.setFontSize(11);
          this.pdf.text(bullet, M + 1, this.y + 3.7);
          this.text(item, { x: M + 7, gap: 0.8 });
        });
        this.y += 1.5;
        break;
      case 'q': {
        const optCount = b.options?.length || 0;
        this.ensure(6 + optCount * 5 + (b.lines || 0) * 8);
        const startY = this.y;
        this.pdf.setFont('helvetica', 'bold');
        this.pdf.setFontSize(11);
        this.pdf.setTextColor(20);
        this.pdf.text(`${b.n}.`, M, this.y + 3.7);
        if (b.marks) {
          this.pdf.setFont('helvetica', 'normal');
          this.pdf.setFontSize(9.5);
          this.pdf.text(`[${pdfSafe(b.marks)}]`, M + CW, this.y + 3.7, { align: 'right' });
        }
        this.y = startY;
        this.text(b.text, { x: M + 8, width: CW - 8 - (b.marks ? 16 : 0), gap: 1 });
        (b.options || []).forEach((o, k) => {
          this.text(`(${OPTION_LETTERS[k]})  ${o}`, { x: M + 12, size: 10.5, gap: 0.6 });
        });
        for (let i = 0; i < (b.lines || 0); i += 1) this.answerLine(M + 8);
        this.y += 2.5;
        break;
      }
      case 'table':
        this.table(b.head, b.rows, b.widths);
        break;
      case 'lines':
        for (let i = 0; i < b.count; i += 1) this.answerLine(M);
        this.y += 2;
        break;
      case 'break':
        this.newPage();
        break;
    }
  }
}

export async function buildPdf(doc: ToolDoc): Promise<Pdf> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = new Writer(pdf);
  for (const b of doc.blocks) w.block(b);
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(140);
    pdf.text(`Made free with KiwiTeach · kiwiteach.com/tools`, M, PAGE_H - 7);
    pdf.text(`${i} / ${pages}`, PAGE_W - M, PAGE_H - 7, { align: 'right' });
  }
  return pdf;
}

export async function downloadPdf(doc: ToolDoc): Promise<void> {
  const pdf = await buildPdf(doc);
  pdf.save(`${doc.filename}.pdf`);
}
