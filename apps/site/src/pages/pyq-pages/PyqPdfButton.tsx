import { Download, ExternalLink, FileText, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { GoogleButton, googleStartHref } from '../../auth/GoogleButton';
import { cn } from '../../lib/utils';

type PdfState = 'checking' | 'ready' | 'signin' | 'missing' | 'error';

/** The signed-in route that serves a year's paper as a PDF (apps/api routes/content.ts). */
export function pyqPdfHref(examSlug: string, year: number, download = false) {
  return `/api/content/pyq/pdf/${examSlug}/${year}${download ? '?download=1' : ''}`;
}

/** "PDF" beside Start test: opens the year's printable paper in a pop-up with a Download button. */
export function PyqPdfButton({
  examSlug,
  examName,
  year,
  className,
}: {
  examSlug: string;
  examName: string;
  year: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={`${examName} ${year} paper as PDF`}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 transition-colors hover:border-zinc-900',
          className,
        )}
      >
        <FileText className="size-3.5" aria-hidden />
        PDF
      </button>
      {open
        ? createPortal(
            <PdfModal
              title={`${examName} ${year} question paper`}
              note="Two-column PDF with answer key"
              href={pyqPdfHref(examSlug, year)}
              downloadHref={pyqPdfHref(examSlug, year, true)}
              onClose={() => setOpen(false)}
            />,
            document.body,
          )
        : null}
    </>
  );
}

/** A PDF behind sign-in: shown in the page, or offered to open and download on phones. */
export function PdfModal({
  title,
  note,
  href,
  downloadHref,
  onClose,
}: {
  title: string;
  /** One line under the title. */
  note: string;
  href: string;
  downloadHref: string;
  onClose: () => void;
}) {
  const [state, setState] = useState<PdfState>('checking');
  // Phones and some browsers cannot show a PDF inside a page: offer Open and Download there.
  const inlineViewer =
    typeof navigator !== 'undefined' &&
    (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled !== false &&
    !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  useEffect(() => {
    let cancelled = false;
    fetch(href, { method: 'HEAD', credentials: 'same-origin' })
      .then((r) => {
        if (cancelled) return;
        setState(
          r.ok ? 'ready' : r.status === 401 ? 'signin' : r.status === 404 ? 'missing' : 'error',
        );
      })
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
    };
  }, [href]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/55 p-3 md:p-6">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative flex w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl',
          state === 'ready' && inlineViewer ? 'h-[92vh] max-w-5xl' : 'max-w-md',
        )}
      >
        <div className="flex items-center gap-3 border-b border-zinc-200 px-4 py-3">
          <FileText className="size-5 shrink-0 text-zinc-900" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate font-heading text-base font-semibold text-zinc-900">{title}</p>
            <p className="text-xs text-zinc-500">{note}</p>
          </div>
          {state === 'ready' ? (
            <a
              href={downloadHref}
              download
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white no-underline transition-colors hover:bg-zinc-700"
            >
              <Download className="size-4" aria-hidden />
              Download
            </a>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {state === 'ready' && inlineViewer ? (
          <iframe title={title} src={href} className="min-h-0 w-full flex-1 border-0 bg-zinc-100" />
        ) : (
          <div className="px-6 py-8 text-center">
            {state === 'checking' ? (
              <p className="text-sm text-zinc-600">Getting the paper…</p>
            ) : state === 'ready' ? (
              <>
                <p className="text-sm text-zinc-600">The full paper with its answer key.</p>
                <div className="mt-5 flex flex-col gap-2">
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-900 no-underline"
                  >
                    <ExternalLink className="size-4" aria-hidden />
                    Open PDF
                  </a>
                  <a
                    href={downloadHref}
                    download
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white no-underline"
                  >
                    <Download className="size-4" aria-hidden />
                    Download PDF
                  </a>
                </div>
              </>
            ) : state === 'signin' ? (
              <>
                <p className="font-heading text-lg font-semibold text-zinc-900">
                  Sign in to get the PDF
                </p>
                <p className="mt-1.5 text-sm text-zinc-600">
                  It's free. The full paper with its answer key opens right after.
                </p>
                <GoogleButton
                  className="mt-5"
                  href={googleStartHref(
                    window.location.pathname + window.location.search + window.location.hash,
                  )}
                />
              </>
            ) : state === 'missing' ? (
              <p className="text-sm text-zinc-600">The PDF of this paper is being prepared.</p>
            ) : (
              <p className="text-sm text-zinc-600">Could not load the PDF. Please try again.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
