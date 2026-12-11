import { Download, Printer } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { printWhenReady } from '../../class-tests/print/paper-style';
import './made.css';

/**
 * Printing from the side panel. The old app opened a new window with its own
 * <style>; this app's security policy allows no <style> tags, so the
 * printable copy is a portal on <body> styled by made.css (hidden on screen),
 * and the page hides everything else while the browser prints. "Save as PDF"
 * in the print dialog gives the PDF.
 */
export function usePrint() {
  const [content, setContent] = useState<ReactNode>(null);
  useEffect(() => {
    if (content === null) return;
    const root = document.querySelector<HTMLElement>('body > .made-print');
    document.body.classList.add('made-printing');
    const done = () => {
      document.body.classList.remove('made-printing');
      setContent(null);
    };
    window.addEventListener('afterprint', done, { once: true });
    // window.print() blocks until the dialog closes in most browsers; afterprint covers the rest.
    void printWhenReady(root).then(done);
    return () => {
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('made-printing');
    };
  }, [content]);
  return {
    print: (node: ReactNode) => setContent(node),
    portal:
      content === null
        ? null
        : createPortal(<div className="made-print paper">{content}</div>, document.body),
  };
}

export const TOOL_BUTTON =
  'inline-flex items-center gap-1.5 rounded-lg border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 text-[12px] font-medium text-kiwi-text-2 hover:bg-kiwi-hover';

export function PrintButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={TOOL_BUTTON}>
      <Printer aria-hidden="true" className="size-4" />
      {label}
    </button>
  );
}

export function DownloadButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={TOOL_BUTTON}>
      <Download aria-hidden="true" className="size-4" />
      {label}
    </button>
  );
}

/** A file name from a title: letters, digits, spaces and dashes. */
export const fileName = (title: string, fallback: string) =>
  (
    title
      .replace(/\$\$?([^$]+)\$\$?/g, '$1')
      .replace(/[^\w -]+/g, '')
      .trim() || fallback
  ).slice(0, 60);

/** Saves text as a file (CSV, Markdown), as the old app's downloads did. */
export function saveFile(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
