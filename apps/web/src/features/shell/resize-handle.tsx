import { type KeyboardEvent, type PointerEvent, useRef } from 'react';

const STEP = 16;

/**
 * The draggable edge between two panels. Drag it, double-click it to reset, or
 * focus it and use the arrow keys. The parent decides what each position means.
 */
export function ResizeHandle({
  label,
  value,
  min,
  max,
  onDrag,
  onDragging,
  onStep,
  onReset,
  className = '',
}: {
  label: string;
  /** Where the edge is now, in the same unit as min and max (for screen readers). */
  value: number;
  min: number;
  max: number;
  /** The pointer's place across the window, in pixels, while dragging. */
  onDrag: (clientX: number) => void;
  /** True when a drag starts, false when it ends. */
  onDragging?: (dragging: boolean) => void;
  /** An arrow key moved the edge by this many pixels (negative is left). */
  onStep: (px: number) => void;
  onReset: () => void;
  className?: string;
}) {
  const dragging = useRef(false);

  function end() {
    if (!dragging.current) return;
    dragging.current = false;
    onDragging?.(false);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      onStep(e.key === 'ArrowLeft' ? -STEP : STEP);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onReset();
    }
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: a focusable separator is the ARIA window splitter; <hr> cannot be dragged.
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title={label}
      onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        // No text selection while dragging; capture keeps the drag over any content.
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        dragging.current = true;
        onDragging?.(true);
      }}
      onPointerMove={(e) => dragging.current && onDrag(e.clientX)}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
      className={`group absolute inset-y-0 z-30 w-2 cursor-col-resize touch-none outline-none ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-transparent transition-colors duration-150 group-hover:bg-brand-500/60 group-focus-visible:bg-brand-500 group-active:bg-brand-500"
      />
    </div>
  );
}
