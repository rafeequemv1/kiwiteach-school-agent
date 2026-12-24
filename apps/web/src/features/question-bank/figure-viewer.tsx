import { Expand, Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../../i18n';

const MAX_ZOOM = 5;
const STEP = 1.5;
const limit = (z: number) => Math.min(MAX_ZOOM, Math.max(1, z));
const spread = (touches: TouchList) => {
  const [a, b] = [touches[0], touches[1]];
  return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
};

/**
 * One figure on the whole screen: it opens as large as fits, zooms with a
 * pinch, a double tap, the wheel or the buttons, and scrolls when larger than
 * the screen. Drawn in <body>, outside the option label the button may sit in.
 * The public site has its own copy (apps/site, features/quiz).
 */
export function FigureViewer({
  src,
  label,
  onClose,
}: {
  src: string;
  label: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState({ width: 0, height: 0 });
  const picture = useRef({ width: 0, height: 0 });

  const measure = () => {
    const box = area.current;
    const { width, height } = picture.current;
    if (!box || !width) return;
    // Small figures are enlarged too, but not until they turn into blocks.
    const s = Math.min((box.clientWidth - 24) / width, (box.clientHeight - 24) / height, 3);
    setFit({ width: width * s, height: height * s });
  };
  const measureRef = useRef(measure);
  measureRef.current = measure;

  useEffect(() => {
    const el = dialog.current;
    const box = area.current;
    if (!el || !box) return;
    if (!el.open) el.showModal();
    const resize = () => measureRef.current();
    window.addEventListener('resize', resize);
    let start = 0;
    let from = 1;
    let now = 1;
    const down = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      start = spread(e.touches);
      setZoom((z) => {
        from = z;
        now = z;
        return z;
      });
    };
    const move = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !start) return;
      e.preventDefault();
      now = limit((from * spread(e.touches)) / start);
      setZoom(now);
    };
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setZoom((z) => limit(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    };
    box.addEventListener('touchstart', down, { passive: true });
    box.addEventListener('touchmove', move, { passive: false });
    box.addEventListener('wheel', wheel, { passive: false });
    return () => {
      window.removeEventListener('resize', resize);
      box.removeEventListener('touchstart', down);
      box.removeEventListener('touchmove', move);
      box.removeEventListener('wheel', wheel);
    };
  }, []);

  // Zooming keeps the middle of what is on screen in the middle.
  const before = useRef(1);
  useEffect(() => {
    const box = area.current;
    if (box) {
      const k = zoom / before.current;
      box.scrollLeft = (box.scrollLeft + box.clientWidth / 2) * k - box.clientWidth / 2;
      box.scrollTop = (box.scrollTop + box.clientHeight / 2) * k - box.clientHeight / 2;
    }
    before.current = zoom;
  }, [zoom]);

  const button =
    'flex size-11 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-40';
  return createPortal(
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={onClose}
      // The test screen's own keys wait while a figure is open.
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === '+' || e.key === '=') setZoom((z) => limit(z * STEP));
        if (e.key === '-') setZoom((z) => limit(z / STEP));
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0 backdrop:bg-black/60"
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a double tap is a shortcut; the buttons and the + and - keys do the same */}
      <div
        ref={area}
        className="flex size-full overflow-auto overscroll-contain"
        style={{ touchAction: 'pan-x pan-y' }}
        onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2.5))}
      >
        <img
          src={src}
          alt={label}
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            picture.current = { width: naturalWidth, height: naturalHeight };
            measure();
          }}
          className="m-auto max-w-none shrink-0 select-none"
          style={
            fit.width ? { width: fit.width * zoom, height: fit.height * zoom } : { opacity: 0 }
          }
        />
      </div>
      <button
        type="button"
        onClick={() => dialog.current?.close()}
        aria-label={t('bank.figureClose')}
        className={`fixed right-3 top-3 ${button}`}
      >
        <X size={20} aria-hidden />
      </button>
      <div className="fixed bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
        <button
          type="button"
          onClick={() => setZoom((z) => limit(z / STEP))}
          disabled={zoom <= 1}
          aria-label={t('bank.figureSmaller')}
          className={button}
        >
          <Minus size={20} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => limit(z * STEP))}
          disabled={zoom >= MAX_ZOOM}
          aria-label={t('bank.figureLarger')}
          className={button}
        >
          <Plus size={20} aria-hidden />
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

/** A faint corner mark that a figure opens: no word, no box. */
function EnlargeHint() {
  return (
    <Expand
      size={12}
      aria-hidden
      className="pointer-events-none absolute right-1 bottom-1 text-kiwi-muted opacity-60 print:hidden"
    />
  );
}

/** A figure that opens in the viewer when tapped. */
export function ZoomableFigure({
  src,
  alt,
  className = '',
  imageClassName,
}: {
  src: string;
  alt: string;
  className?: string;
  imageClassName: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('bank.enlargeLabel', { label: alt })}
        className={`relative cursor-zoom-in ${className}`}
      >
        <img src={src} alt={alt} loading="lazy" className={`mx-auto ${imageClassName}`} />
        <EnlargeHint />
      </button>
      {open ? <FigureViewer src={src} label={alt} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/**
 * The picture of an answer option. While answering, a tap on it chooses the
 * option; once the option cannot be changed, a tap opens the picture.
 */
export function OptionPicture({
  src,
  alt,
  className,
  tapOpens,
}: {
  src: string;
  alt: string;
  className: string;
  tapOpens: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the enlarge button beside it does the same */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className={`touch-manipulation ${tapOpens ? 'cursor-zoom-in' : ''} ${className}`}
        onClick={(e) => {
          if (!tapOpens) return;
          e.preventDefault();
          setOpen(true);
        }}
      />
      {open ? <FigureViewer src={src} label={alt} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** The same faint mark on an answer option, under its letter; it opens the option's picture. */
export function EnlargeButton({ src, alt }: { src: string; alt: string }) {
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
        aria-label={t('bank.enlargeLabel', { label: alt })}
        className="-m-2 flex size-10 items-center justify-center text-kiwi-muted opacity-60 hover:opacity-100 print:hidden"
      >
        <Expand size={12} aria-hidden />
      </button>
      {open ? <FigureViewer src={src} label={alt} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
