import { ChevronLeft, ChevronRight, Maximize, Minimize } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { downloadPptx } from './deck-export';
import { parseSlides } from './parse';
import { DownloadButton, PrintButton, TOOL_BUTTON, usePrint } from './print';
import { RichText } from './rich-text';
import { SlideCanvas } from './slide-canvas';
import { type DressedSlide, dressDeck } from './slide-layout';

/** The printable deck ("Save as PDF"): one designed slide a landscape page. */
export function PrintedDeck({ deck }: { deck: DressedSlide[] }) {
  return deck.map((d, i) => (
    <section key={i} className="made-slide-page">
      <SlideCanvas dressed={d} />
    </section>
  ));
}

/**
 * A slide deck the assistant wrote, designed as the old School Agent drew
 * it: page through it with thumbnails, present it full screen, download it
 * as PowerPoint or print it as a PDF.
 */
export function SlideDeck({ source, title }: { source: string; title?: string }) {
  const slides = useMemo(() => parseSlides(source), [source]);
  const deck = useMemo(() => dressDeck(slides), [slides]);
  const [at, setAt] = useState(0);
  const [presenting, setPresenting] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const printer = usePrint();
  const count = deck.length;

  useEffect(() => {
    const onChange = () => setPresenting(document.fullscreenElement === stage.current);
    // While presenting, arrow keys, space and Page keys move between slides.
    const onKey = (e: KeyboardEvent) => {
      if (document.fullscreenElement !== stage.current) return;
      const step =
        e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' '
          ? 1
          : e.key === 'ArrowLeft' || e.key === 'PageUp'
            ? -1
            : 0;
      if (!step) return;
      e.preventDefault();
      setAt((a) => Math.max(0, Math.min(count - 1, a + step)));
    };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKey);
    };
  }, [count]);

  if (count === 0) return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  const index = Math.min(at, count - 1);
  const current = deck[index] as DressedSlide;
  const go = (n: number) => setAt(Math.max(0, Math.min(count - 1, n)));
  const name = title ?? slides[0]?.title;
  const present = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.current?.requestFullscreen?.();
  };

  return (
    <figure className="grid min-w-0 gap-2">
      <figcaption className="sr-only">{t('made.slides')}</figcaption>
      <section
        ref={stage}
        aria-label={t('made.slideOf', { n: index + 1, total: count })}
        className={
          presenting
            ? 'relative flex items-center justify-center bg-black'
            : 'relative overflow-hidden rounded-xl border border-kiwi-border'
        }
      >
        <SlideCanvas
          dressed={current}
          className={`text-slate-900 ${presenting ? 'w-[min(100vw,calc(100vh*16/9))]' : ''}`}
        />
        <span className="absolute right-3 bottom-2 rounded bg-white/80 px-1.5 text-slate-600 text-xs">
          {index + 1} / {count}
        </span>
      </section>
      {current.slide.notes && (
        <p className="text-kiwi-muted text-sm">
          <strong className="font-medium">{t('made.notesLabel')}</strong>{' '}
          <RichText text={current.slide.notes} />
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <DeckButton label={t('made.prev')} disabled={index === 0} onClick={() => go(index - 1)}>
          <ChevronLeft aria-hidden="true" className="size-4" />
        </DeckButton>
        <DeckButton
          label={t('made.next')}
          disabled={index === count - 1}
          onClick={() => go(index + 1)}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </DeckButton>
        <button type="button" onClick={present} className={TOOL_BUTTON}>
          {presenting ? (
            <Minimize aria-hidden="true" className="size-4" />
          ) : (
            <Maximize aria-hidden="true" className="size-4" />
          )}
          {t('made.present')}
        </button>
        <DownloadButton label={t('made.pptx')} onClick={() => void downloadPptx(slides, name)} />
        <PrintButton
          label={t('deck.pdf')}
          onClick={() => printer.print(<PrintedDeck deck={deck} />)}
        />
      </div>
      <ol aria-label={t('made.thumbnails')} className="flex gap-2 overflow-x-auto pb-1">
        {deck.map((d, i) => (
          <li key={i} className="shrink-0">
            <button
              type="button"
              aria-label={t('made.goToSlide', { n: i + 1 })}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => go(i)}
              className={`block w-28 overflow-hidden rounded-md border-2 ${
                i === index
                  ? 'border-teal-600'
                  : 'border-kiwi-border hover:border-kiwi-border-strong'
              }`}
            >
              <SlideCanvas dressed={d} className="pointer-events-none text-slate-900" />
            </button>
          </li>
        ))}
      </ol>
      {printer.portal}
    </figure>
  );
}

function DeckButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-8 items-center justify-center rounded-lg border border-kiwi-border hover:bg-kiwi-hover disabled:opacity-40"
    >
      {children}
    </button>
  );
}
