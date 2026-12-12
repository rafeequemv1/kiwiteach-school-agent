import { type RefObject, useLayoutEffect, useState } from 'react';

const PX_PER_MM = 96 / 25.4;

/**
 * How far to shrink a printed sheet so it fits the panel's width: the A4
 * page keeps its real layout and line breaks, only smaller, as the old
 * paper preview scaled its pages.
 */
export function useFitZoom(ref: RefObject<HTMLElement | null>, sheetMm: number, gutterPx = 24) {
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const width = el.clientWidth - gutterPx;
      if (width <= 0) return;
      setZoom(Math.min(1, Math.max(0.3, width / (sheetMm * PX_PER_MM))));
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, sheetMm, gutterPx]);
  return zoom;
}
