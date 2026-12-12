import { FRAME, MARK_SIZE, MARKS, ORIENT, omrPages, type Pt } from './omr-geometry';
import { type Gray, homography, project } from './omr-image';

/**
 * Draws a filled OMR sheet as a photo would see it, for the reader's tests:
 * the frame mapped onto the image by any four corner points, dark paper
 * around the page, noise, and the student's marks.
 */

export interface Filled {
  questionCount: number;
  /** One character per question: A-D fills that bubble, '*' fills A and C, others none. */
  answers: string;
  roll: string;
  setCode: 'A' | 'B' | 'C' | 'D' | null;
  /** Question numbers (1-based) whose B bubble gets a faint smudge. */
  smudges?: number[];
  page?: number;
}

type Shape = { centre: Pt; half: number; inside: (dx: number, dy: number) => boolean; ink: number };

const square = (centre: Pt, size: number, ink: number): Shape => ({
  centre,
  half: size / 2,
  inside: (dx, dy) => Math.abs(dx) <= size / 2 && Math.abs(dy) <= size / 2,
  ink,
});
const disc = (centre: Pt, r: number, ink: number): Shape => ({
  centre,
  half: r,
  inside: (dx, dy) => dx * dx + dy * dy <= r * r,
  ink,
});
const ring = (centre: Pt, r: number, ink: number): Shape => ({
  centre,
  half: r,
  inside: (dx, dy) => {
    const d = dx * dx + dy * dy;
    return d <= r * r && d >= (r - 0.25) ** 2;
  },
  ink,
});

function random(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

/** `corners`: where the four mark centres land in the image (TL, TR, BL, BR). */
export function drawSheet(width: number, height: number, corners: Pt[], sheet: Filled): Gray {
  const toImage = homography(MARKS, corners);
  const toFrame = homography(corners, MARKS);
  const noise = random(7);
  const data = new Uint8Array(width * height);
  // The page reaches 8 mm past the frame; the desk around it is dark.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const f = project(toFrame, { x, y });
      const onPage = f.x > -8 && f.y > -8 && f.x < FRAME.w + 8 && f.y < FRAME.h + 8;
      data[y * width + x] = (onPage ? 225 : 70) + Math.floor(noise() * 24) - 12;
    }
  }
  const page = omrPages(sheet.questionCount)[sheet.page ?? 0];
  if (!page) throw new Error('no such sheet');
  const shapes: Shape[] = [
    ...MARKS.map((m) => square(m, MARK_SIZE, 15)),
    square(ORIENT, ORIENT.size, 15),
    // Header text, roughly.
    ...Array.from({ length: 30 }, (_, i) => square({ x: 40 + i * 3.5, y: 14 }, 1.6, 40)),
  ];
  const bubbles = [...page.roll.flat(), ...page.set, ...page.questions.flatMap((q) => q.bubbles)];
  for (const b of bubbles) shapes.push(ring(b, 1.8, 90));
  [...sheet.roll].forEach((digit, d) => {
    const spot = page.roll[d]?.[Number(digit)];
    if (spot) shapes.push(disc(spot, 1.75, 35));
  });
  if (sheet.setCode) {
    const spot = page.set['ABCD'.indexOf(sheet.setCode)];
    if (spot) shapes.push(disc(spot, 1.75, 35));
  }
  const own = page.sheet[page.index];
  if (own) shapes.push(disc(own, 1.8, 10));
  page.questions.forEach((q, i) => {
    const mark = sheet.answers[i] ?? '-';
    const fill = mark === '*' ? [0, 2] : 'ABCD'.includes(mark) ? ['ABCD'.indexOf(mark)] : [];
    for (const k of fill) {
      const spot = q.bubbles[k];
      if (spot) shapes.push(disc(spot, 1.7, 40));
    }
    if (sheet.smudges?.includes(q.number) && q.bubbles[1]) {
      shapes.push(disc(q.bubbles[1], 1.6, 175));
    }
  });
  for (const s of shapes) {
    const box = [-1, 1].flatMap((sx) =>
      [-1, 1].map((sy) =>
        project(toImage, { x: s.centre.x + sx * s.half, y: s.centre.y + sy * s.half }),
      ),
    );
    const x0 = Math.max(0, Math.floor(Math.min(...box.map((p) => p.x))) - 1);
    const x1 = Math.min(width - 1, Math.ceil(Math.max(...box.map((p) => p.x))) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(...box.map((p) => p.y))) - 1);
    const y1 = Math.min(height - 1, Math.ceil(Math.max(...box.map((p) => p.y))) + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const f = project(toFrame, { x, y });
        if (s.inside(f.x - s.centre.x, f.y - s.centre.y)) {
          data[y * width + x] = Math.min(
            data[y * width + x] ?? 255,
            s.ink + Math.floor(noise() * 10),
          );
        }
      }
    }
  }
  return { width, height, data };
}

/** Corner points for a page `scale` pixels per millimetre, turned `degrees` about the image centre. */
export function placed(width: number, height: number, scale: number, degrees: number): Pt[] {
  const a = (degrees * Math.PI) / 180;
  return MARKS.map((m) => {
    const x = (m.x - FRAME.w / 2) * scale;
    const y = (m.y - FRAME.h / 2) * scale;
    return {
      x: width / 2 + x * Math.cos(a) - y * Math.sin(a),
      y: height / 2 + x * Math.sin(a) + y * Math.cos(a),
    };
  });
}
