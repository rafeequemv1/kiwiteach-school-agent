import { ChevronLeft, ChevronRight, Download, Maximize } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { MathText } from '../../question-bank/math';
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
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-[4cqh] px-[7%] py-[5%] [container-type:size]">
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

/** Maths stays as its LaTeX source in PowerPoint, without the $ signs. */
const plain = (text: string) => text.replace(/\$\$?([^$]+)\$\$?/g, '$1');

async function downloadPptx(slides: Slide[]) {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  for (const s of slides) {
    const slide = pptx.addSlide();
    slide.addShape('rect', { x: 0, y: 0, w: '100%', h: 0.12, fill: { color: '6366F1' } });
    slide.addText(plain(s.title), { x: 0.8, y: 0.6, w: 11.7, h: 1.2, fontSize: 36, bold: true });
    if (s.bullets.length > 0) {
      slide.addText(
        s.bullets.map((b) => ({ text: plain(b), options: { bullet: true, breakLine: true } })),
        { x: 0.8, y: 2, w: 11.7, h: 4.8, fontSize: 22, valign: 'top' },
      );
    }
    if (s.notes) slide.addNotes(s.notes);
  }
  const name =
    plain(slides[0]?.title ?? 'Slides')
      .replace(/[^\w -]+/g, '')
      .trim() || 'Slides';
  await pptx.writeFile({ fileName: `${name.slice(0, 60)}.pptx` });
}
