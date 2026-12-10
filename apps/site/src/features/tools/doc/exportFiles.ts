import { docTableToCsv, docToHtml, docToText, docToWordHtml, type ToolDoc } from './toolDoc';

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
