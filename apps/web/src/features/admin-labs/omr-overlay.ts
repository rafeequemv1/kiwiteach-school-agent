import { BUBBLE, MARK_SIZE, MARKS, omrPages, type Pt } from '../paper-results/omr-geometry';
import type { Gray } from '../paper-results/omr-image';
import { project } from '../paper-results/omr-image';
import { type SheetRead, thresholds } from '../paper-results/omr-read';

/**
 * Draws a sheet image with what the OMR reader saw on top: the corner
 * squares it found and every bubble coloured by how dark it read.
 */

const MAX_SIDE = 1100;
const COLOURS = { filled: '#16a34a', faint: '#d97706', empty: '#9ca3af', mark: '#2563eb' };

export function drawOverlay(
  canvas: HTMLCanvasElement,
  gray: Gray,
  map: readonly number[] | null,
  read: SheetRead | null,
  questionCount: number,
): void {
  const scale = Math.min(1, MAX_SIDE / Math.max(gray.width, gray.height));
  const w = Math.round(gray.width * scale);
  const h = Math.round(gray.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  // The grey image at full size, then scaled down onto the visible canvas.
  const full = document.createElement('canvas');
  full.width = gray.width;
  full.height = gray.height;
  const rgba = new Uint8ClampedArray(gray.width * gray.height * 4);
  for (let i = 0; i < gray.data.length; i++) {
    const v = gray.data[i] ?? 0;
    rgba[i * 4] = v;
    rgba[i * 4 + 1] = v;
    rgba[i * 4 + 2] = v;
    rgba[i * 4 + 3] = 255;
  }
  full.getContext('2d')?.putImageData(new ImageData(rgba, gray.width, gray.height), 0, 0);
  canvas.width = w;
  canvas.height = h;
  ctx.drawImage(full, 0, 0, w, h);
  if (!map) return;

  const at = (p: Pt) => {
    const q = project(map, p);
    return { x: q.x * scale, y: q.y * scale };
  };
  // Pixels per millimetre near the top-left mark, for bubble sizes.
  const a = at(MARKS[0]);
  const b = at(MARKS[1]);
  const mm = Math.hypot(b.x - a.x, b.y - a.y) / (MARKS[1].x - MARKS[0].x);
  ctx.lineWidth = Math.max(1, mm * 0.35);

  ctx.strokeStyle = COLOURS.mark;
  for (const m of MARKS) {
    const c = at(m);
    const s = MARK_SIZE * mm;
    ctx.strokeRect(c.x - s / 2, c.y - s / 2, s, s);
  }

  const page = omrPages(questionCount)[read?.page ?? 0];
  if (!page) return;
  const t = read ? thresholds(read.levels) : null;
  const ring = (p: Pt, colour: string) => {
    const c = at(p);
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(c.x, c.y, (BUBBLE / 2) * mm, 0, Math.PI * 2);
    ctx.stroke();
  };
  for (const spot of [...page.roll.flat(), ...page.set, ...page.sheet]) ring(spot, COLOURS.empty);
  page.questions.forEach((q, i) => {
    q.bubbles.forEach((bubble, k) => {
      const level = read?.levels[i]?.[k] ?? 0;
      const colour =
        t && level >= t.filled
          ? COLOURS.filled
          : t && level >= t.faint
            ? COLOURS.faint
            : COLOURS.empty;
      ring(bubble, colour);
    });
  });
}
