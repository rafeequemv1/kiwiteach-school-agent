import { useState } from 'react';
import {
  type FigureLayout,
  type FigureSlot,
  figureGridClassName,
  resolveFigureGridKind,
} from '../../../utils/questionFigures';

export function QuestionFigureLightbox({
  src,
  onClose,
  label,
}: {
  src: string;
  onClose: () => void;
  label?: string;
}) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: click-outside-to-close is a pointer convenience; kept as in the original site
    <div
      className="fixed inset-0 z-220 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={label || 'Figure'}
    >
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: only stops the backdrop click from closing the dialog */}
      <img
        src={src}
        alt={label || 'Figure'}
        className="max-h-[90vh] max-w-[92vw] rounded-lg bg-white object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

export function QuestionFigureGrid({
  slots,
  layout = 'auto',
  variant = 'screen',
  showLabels = true,
  maxHeightClass,
  onOpen,
}: {
  slots: FigureSlot[];
  layout?: FigureLayout | null;
  variant?: 'screen' | 'paper' | 'thumb' | 'cbt' | 'review';
  showLabels?: boolean;
  maxHeightClass?: string;
  onOpen?: (src: string) => void;
}) {
  const [openSrc, setOpenSrc] = useState<string | null>(null);
  if (!slots.length) return null;
  const kind = resolveFigureGridKind(slots.length, layout);
  const hideLabel = !showLabels || (slots.length === 1 && kind === 'single');
  const imgClass =
    maxHeightClass ||
    (variant === 'thumb'
      ? 'h-12 w-[3.6rem] object-contain'
      : variant === 'paper'
        ? 'max-h-[42mm] w-full object-contain mix-blend-multiply'
        : variant === 'review'
          ? 'max-h-[68mm] w-full object-contain mix-blend-multiply'
          : variant === 'cbt'
            ? 'max-h-52 w-full object-contain'
            : 'max-h-40 w-full object-contain');

  return (
    <>
      <div className={figureGridClassName(kind)}>
        {slots.map((slot) => (
          <button
            key={`${slot.label}-${slot.index}`}
            type="button"
            title={hideLabel ? 'View full figure' : `View figure ${slot.label}`}
            onClick={(e) => {
              e.stopPropagation();
              if (onOpen) onOpen(slot.src);
              else setOpenSrc(slot.src);
            }}
            className="relative flex min-w-0 items-center justify-center rounded border border-zinc-200 bg-white p-1 hover:border-zinc-400"
          >
            {!hideLabel ? (
              <span className="absolute left-1 top-1 z-10 rounded bg-zinc-900/80 px-1 text-[9px] font-bold text-white">
                {slot.label}
              </span>
            ) : null}
            <img
              src={slot.src}
              alt={hideLabel ? 'Figure' : `Figure ${slot.label}`}
              className={`${imgClass} cursor-zoom-in`}
            />
          </button>
        ))}
      </div>
      {openSrc ? <QuestionFigureLightbox src={openSrc} onClose={() => setOpenSrc(null)} /> : null}
    </>
  );
}
