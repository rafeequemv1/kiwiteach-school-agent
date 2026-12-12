import { ChevronLeft, ChevronRight, Download, Maximize } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { MathText } from '../../question-bank/math';
import { downloadPptx } from './deck-export';
import { parseSlides, type Slide } from './parse';

/** A slide deck the assistant wrote: page through it, present it full screen, or download it. */
export function SlideDeck({ source }: { source: string }) {
  const slides = parseSlides(source);
  const [at, setAt] = useState(0);
  const deck = useRef<HTMLElement>(null);
  const count = slides.length;
  // While presenting full screen, arrow keys, space and Page keys move between slides.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.fullscreenElement !== deck.current) return;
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
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count]);
  if (slides.length === 0) return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  const index = Math.min(at, slides.length - 1);
  const slide = slides[index] as Slide;
  const go = (n: number) => setAt(Math.max(0, Math.min(slides.length - 1, n)));

  return (
    <figure className="grid min-w-0 gap-2">
      <figcaption className="sr-only">{t('made.slides')}</figcaption>
      <section
        ref={deck}
        aria-label={t('made.slideOf', { n: index + 1, total: slides.length })}
        className="relative flex aspect-video flex-col overflow-hidden rounded-xl border border-kiwi-border bg-white text-slate-900 [&:fullscreen]:rounded-none [&:fullscreen]:border-0"
      >
        <div className="h-1.5 shrink-0 bg-brand-500" />
        <div className="flex min-h-0 flex-1 items-center gap-[4%] px-[7%] py-[5%] [container-type:size]">
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-[4cqh]">
            <h3 className="font-semibold text-[clamp(1.1rem,9cqh,4.5rem)] leading-tight tracking-tight">
              <MathText text={slide.title} />
            </h3>
            {slide.bullets.length > 0 && (
              <ul className="grid list-disc gap-[1.5cqh] pl-[1.2em] text-[clamp(0.85rem,5.6cqh,2.75rem)] leading-snug">
                {slide.bullets.map((b, i) => (
                  <li key={i}>
                    <MathText text={b} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          {slide.image && (
            <img
              src={slide.image}
              alt=""
              className="max-h-[80cqh] w-[42%] shrink-0 object-contain"
            />
          )}
        </div>
        <span className="absolute right-3 bottom-2 text-slate-500 text-xs">
          {index + 1} / {slides.length}
        </span>
      </section>
      {slide.notes && (
        <p className="text-kiwi-muted text-sm">{t('made.notes', { notes: slide.notes })}</p>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <DeckButton label={t('made.prev')} disabled={index === 0} onClick={() => go(index - 1)}>
          <ChevronLeft aria-hidden="true" className="size-4" />
        </DeckButton>
        <DeckButton
          label={t('made.next')}
          disabled={index === slides.length - 1}
          onClick={() => go(index + 1)}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </DeckButton>
        <button
          type="button"
          onClick={() => void deck.current?.requestFullscreen?.()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-kiwi-border px-2.5 py-1.5 hover:bg-kiwi-hover"
        >
          <Maximize aria-hidden="true" className="size-4" />
          {t('made.present')}
        </button>
        <button
          type="button"
          onClick={() => void downloadPptx(slides)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-kiwi-border px-2.5 py-1.5 hover:bg-kiwi-hover"
        >
          <Download aria-hidden="true" className="size-4" />
          {t('made.pptx')}
        </button>
      </div>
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
