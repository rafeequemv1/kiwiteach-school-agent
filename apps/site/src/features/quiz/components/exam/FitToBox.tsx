import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

/** Smallest a question may shrink to; below this it scrolls instead (very long items only). */
const MIN_SCALE = 0.5;
/** With an explanation to read, text stays close to full size and the page scrolls. */
export const READING_SCALE = 0.9;

/**
 * Shows its content whole in the space it has: when the content is taller,
 * it is scaled down (CSS zoom, so text reflows) just enough to fit, so a
 * question and all its choices are on screen without scrolling. Refits when
 * the window, the content or a picture's size changes.
 */
export function FitToBox({
  fitKey,
  minScale = MIN_SCALE,
  className,
  children,
}: {
  fitKey: string;
  minScale?: number;
  className: string;
  children: ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [tooTall, setTooTall] = useState(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    let frame = 0;
    let last = '';
    const fits = (s: number) => {
      inner.style.zoom = String(s);
      return inner.getBoundingClientRect().height <= box.clientHeight + 0.5;
    };
    const fit = () => {
      const space = box.clientHeight;
      if (space <= 0) return;
      let s = 1;
      if (!fits(1)) {
        // Binary search the largest scale that fits.
        let lo = minScale;
        let hi = 1;
        for (let i = 0; i < 8; i += 1) {
          const mid = (lo + hi) / 2;
          if (fits(mid)) lo = mid;
          else hi = mid;
        }
        s = lo;
      }
      const over = !fits(s);
      const state = `${s.toFixed(3)}:${over}`;
      if (state !== last) {
        last = state;
        setTooTall(over);
      }
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    fit();
    box.scrollTop = 0;
    const observer = new ResizeObserver(schedule);
    observer.observe(box);
    for (const child of Array.from(inner.children)) observer.observe(child);
    // Pictures and formulas that load late change the height.
    inner.addEventListener('load', schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      inner.removeEventListener('load', schedule, true);
    };
  }, [fitKey, minScale]);

  return (
    <div
      ref={boxRef}
      className={`min-h-0 flex-1 ${tooTall ? 'overflow-y-auto custom-scrollbar' : 'overflow-hidden'}`}
    >
      <div ref={innerRef} className={className}>
        {children}
      </div>
    </div>
  );
}
