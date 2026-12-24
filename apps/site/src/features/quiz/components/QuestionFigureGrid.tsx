import {
  type FigureLayout,
  type FigureSlot,
  figureGridClassName,
  resolveFigureGridKind,
} from '@kiwiteach/questions/figures';
import { useState } from 'react';
import { EnlargeSign, FigureViewer } from './FigureViewer';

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
            className="relative flex min-w-0 flex-col items-center justify-center rounded border border-zinc-200 bg-white p-1 hover:border-zinc-400"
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
            {variant === 'thumb' ? null : <EnlargeSign />}
          </button>
        ))}
      </div>
      {openSrc ? <FigureViewer src={openSrc} onClose={() => setOpenSrc(null)} /> : null}
    </>
  );
}
