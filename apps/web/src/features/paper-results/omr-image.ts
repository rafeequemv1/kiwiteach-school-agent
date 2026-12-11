import type { Pt } from './omr-geometry';

/**
 * Image basics for reading OMR sheets without a library: a grey image,
 * finding the four solid corner squares, and the perspective map from the
 * sheet's frame (millimetres) to the photo (pixels).
 */

export interface Gray {
  width: number;
  height: number;
  /** One byte per pixel, 0 black to 255 white, row by row. */
  data: Uint8Array;
}

export function grayFromRgba(rgba: Uint8ClampedArray, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i += 1, p += 4) {
    data[i] = ((rgba[p] ?? 0) * 77 + (rgba[p + 1] ?? 0) * 150 + (rgba[p + 2] ?? 0) * 29) >> 8;
  }
  return { width, height, data };
}

/** Averages `factor` x `factor` blocks, so finding marks stays quick on big photos. */
function shrink(g: Gray, factor: number): Gray {
  if (factor <= 1) return g;
  const width = Math.floor(g.width / factor);
  const height = Math.floor(g.height / factor);
  const data = new Uint8Array(width * height);
  const n = factor * factor;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let dy = 0; dy < factor; dy += 1) {
        const row = (y * factor + dy) * g.width + x * factor;
        for (let dx = 0; dx < factor; dx += 1) sum += g.data[row + dx] ?? 0;
      }
      data[y * width + x] = sum / n;
    }
  }
  return { width, height, data };
}

/** Otsu's threshold: the grey level that best splits ink from paper. */
export function otsu(g: Gray): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of g.data) hist[v] = (hist[v] ?? 0) + 1;
  const total = g.data.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i += 1) sumAll += i * (hist[i] ?? 0);
  let sumB = 0;
  let weightB = 0;
  let best = 0;
  let threshold = 127;
  for (let i = 0; i < 256; i += 1) {
    weightB += hist[i] ?? 0;
    if (weightB === 0) continue;
    const weightF = total - weightB;
    if (weightF === 0) break;
    sumB += i * (hist[i] ?? 0);
    const meanB = sumB / weightB;
    const meanF = (sumAll - sumB) / weightF;
    const between = weightB * weightF * (meanB - meanF) ** 2;
    if (between > best) {
      best = between;
      threshold = i;
    }
  }
  return threshold;
}

interface Blob {
  x: number;
  y: number;
  side: number;
}

/** Solid, compact dark blobs (squares and filled circles) not touching the image edge. */
function solidBlobs(g: Gray, threshold: number): Blob[] {
  const { width, height, data } = g;
  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  const out: Blob[] = [];
  for (let start = 0; start < data.length; start += 1) {
    if (seen[start] || (data[start] ?? 255) >= threshold) continue;
    let top = 0;
    stack[top++] = start;
    seen[start] = 1;
    let count = 0;
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let syy = 0;
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    while (top > 0) {
      const p = stack[--top] as number;
      const x = p % width;
      const y = (p - x) / width;
      count += 1;
      sx += x;
      sy += y;
      sxx += x * x;
      syy += y * y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const next = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width];
      for (const q of next) {
        if (q < 0 || q >= data.length || seen[q] || (data[q] ?? 255) >= threshold) continue;
        seen[q] = 1;
        stack[top++] = q;
      }
    }
    if (count < 16 || minX === 0 || minY === 0 || maxX === width - 1 || maxY === height - 1) {
      continue;
    }
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const mx = sx / count;
    const my = sy / count;
    // Spread around the centre over area: 1/6 for a square at any angle, about 0.16 for a disc.
    const spread = (sxx / count - mx * mx + syy / count - my * my) / count;
    const aspect = bw / bh;
    if (count / (bw * bh) < 0.45 || aspect < 0.5 || aspect > 2) continue;
    if (spread < 0.13 || spread > 0.23) continue;
    out.push({ x: mx + 0.5, y: my + 0.5, side: Math.sqrt(count) });
  }
  return out;
}

function corners(blobs: readonly Blob[]): [Blob, Blob, Blob, Blob] | null {
  if (blobs.length < 4) return null;
  const by = (score: (b: Blob) => number) =>
    blobs.reduce((best, b) => (score(b) < score(best) ? b : best));
  const tl = by((b) => b.x + b.y);
  const tr = by((b) => b.y - b.x);
  const bl = by((b) => b.x - b.y);
  const br = by((b) => -(b.x + b.y));
  return new Set([tl, tr, bl, br]).size === 4 ? [tl, tr, bl, br] : null;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * The centres of the four corner squares in image pixels (top-left,
 * top-right, bottom-left, bottom-right), or null when they cannot be found.
 * `markRatio` is a mark's side over the distance between mark centres.
 */
export function findMarks(g: Gray, markRatio: number, frameRatio: number): Pt[] | null {
  const factor = Math.max(1, Math.ceil(Math.max(g.width, g.height) / 1000));
  const small = shrink(g, factor);
  const all = solidBlobs(small, Math.min(otsu(small), 160));
  const minSide = 0.006 * Math.min(small.width, small.height);
  let blobs = all.filter((b) => b.side >= minSide);
  let found = corners(blobs);
  // Keep only blobs the size a corner square should be, until the choice settles.
  for (let round = 0; found && round < 4; round += 1) {
    const [tl, tr, bl, br] = found;
    const span = (dist(tl, tr) + dist(bl, br)) / 2;
    const side = span * markRatio;
    const sized = all.filter((b) => b.side >= side * 0.55 && b.side <= side * 1.6);
    if (sized.length === blobs.length && sized.every((b, i) => b === blobs[i])) break;
    blobs = sized;
    found = corners(blobs);
  }
  if (!found) return null;
  const [tl, tr, bl, br] = found;
  const width = (dist(tl, tr) + dist(bl, br)) / 2;
  const height = (dist(tl, bl) + dist(tr, br)) / 2;
  const ratio = height / width;
  if (ratio < frameRatio * 0.7 || ratio > frameRatio * 1.4) return null;
  return found.map((b) => ({ x: b.x * factor, y: b.y * factor }));
}

/** The 3x3 perspective map taking the four `from` points onto the four `to` points. */
export function homography(from: readonly Pt[], to: readonly Pt[]): number[] {
  // Eight equations, a[0..7] with a[8] = 1, solved by Gaussian elimination.
  const m: number[][] = [];
  from.forEach((p, i) => {
    const q = to[i] as Pt;
    m.push([p.x, p.y, 1, 0, 0, 0, -q.x * p.x, -q.x * p.y, q.x]);
    m.push([0, 0, 0, p.x, p.y, 1, -q.y * p.x, -q.y * p.y, q.y]);
  });
  for (let c = 0; c < 8; c += 1) {
    let pivot = c;
    for (let r = c + 1; r < 8; r += 1) {
      if (Math.abs(m[r]?.[c] ?? 0) > Math.abs(m[pivot]?.[c] ?? 0)) pivot = r;
    }
    [m[c], m[pivot]] = [m[pivot] as number[], m[c] as number[]];
    const row = m[c] as number[];
    const lead = row[c] as number;
    if (Math.abs(lead) < 1e-12) throw new Error('Degenerate corner points.');
    for (let k = c; k < 9; k += 1) row[k] = (row[k] as number) / lead;
    for (let r = 0; r < 8; r += 1) {
      if (r === c) continue;
      const other = m[r] as number[];
      const f = other[c] as number;
      if (f === 0) continue;
      for (let k = c; k < 9; k += 1) other[k] = (other[k] as number) - f * (row[k] as number);
    }
  }
  return [...m.map((r) => r[8] as number), 1];
}

export function project(h: readonly number[], p: Pt): Pt {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, k = 0, l = 1] = h;
  const w = g * p.x + k * p.y + l;
  return { x: (a * p.x + b * p.y + c) / w, y: (d * p.x + e * p.y + f) / w };
}

/** Mean grey inside a circle given in frame millimetres. */
export function sampleDisc(g: Gray, h: readonly number[], centre: Pt, radius: number): number {
  const step = radius / 3;
  let sum = 0;
  let n = 0;
  for (let dy = -radius; dy <= radius + 1e-9; dy += step) {
    for (let dx = -radius; dx <= radius + 1e-9; dx += step) {
      if (dx * dx + dy * dy > radius * radius + 1e-9) continue;
      const p = project(h, { x: centre.x + dx, y: centre.y + dy });
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (x < 0 || y < 0 || x >= g.width || y >= g.height) continue;
      sum += g.data[y * g.width + x] ?? 255;
      n += 1;
    }
  }
  return n ? sum / n : 255;
}
