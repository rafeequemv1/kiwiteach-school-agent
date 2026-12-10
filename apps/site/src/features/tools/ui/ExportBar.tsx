import { Copy, FileDown, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useState } from 'react';
import { copyDocText, downloadCsv, downloadWord, printDoc } from '../doc/exportFiles';
import { downloadPdf } from '../doc/pdfExport';
import type { ToolDoc } from '../doc/toolDoc';
import { docTableToCsv } from '../doc/toolDoc';

type Props = {
  doc: ToolDoc;
  /** Show the CSV button (tools whose main content is one table). */
  csv?: boolean;
  /** Replace the PDF action (e.g. the OMR sheet uses its own PDF layout). */
  onPdf?: () => Promise<void> | void;
  hideWord?: boolean;
};

export function ExportBar({ doc, csv, onPdf, hideWord }: Props) {
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus(''), 2500);
  };

  const run = async (label: string, fn: () => Promise<unknown> | unknown) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      flash(label);
    } catch (e) {
      console.error('[tools] export failed', e);
      flash('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const btn =
    'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:opacity-50';
  return (
    <div
      className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-2 bg-zinc-50/95 px-1 py-2 backdrop-blur-sm"
      data-testid="export-bar"
    >
      <button
        type="button"
        disabled={busy}
        className={`${btn} border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700`}
        onClick={() => run('PDF downloaded', onPdf ?? (() => downloadPdf(doc)))}
      >
        <FileDown className="h-4 w-4" aria-hidden /> Download PDF
      </button>
      {!hideWord ? (
        <button
          type="button"
          disabled={busy}
          className={`${btn} border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50`}
          onClick={() => run('Word file downloaded', () => downloadWord(doc))}
        >
          <FileText className="h-4 w-4" aria-hidden /> Word
        </button>
      ) : null}
      {csv && docTableToCsv(doc) ? (
        <button
          type="button"
          disabled={busy}
          className={`${btn} border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50`}
          onClick={() => run('CSV downloaded', () => downloadCsv(doc))}
        >
          <FileSpreadsheet className="h-4 w-4" aria-hidden /> CSV
        </button>
      ) : null}
      {!hideWord ? (
        <button
          type="button"
          disabled={busy}
          className={`${btn} border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50`}
          onClick={() =>
            run('Copied', async () => {
              if (!(await copyDocText(doc))) throw new Error('Clipboard unavailable');
            })
          }
        >
          <Copy className="h-4 w-4" aria-hidden /> Copy text
        </button>
      ) : null}
      {!hideWord ? (
        <button
          type="button"
          disabled={busy}
          className={`${btn} border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50`}
          onClick={() => run('Opening print…', () => printDoc(doc))}
        >
          <Printer className="h-4 w-4" aria-hidden /> Print
        </button>
      ) : null}
      <span role="status" aria-live="polite" className="text-sm font-medium text-emerald-700">
        {status}
      </span>
    </div>
  );
}
