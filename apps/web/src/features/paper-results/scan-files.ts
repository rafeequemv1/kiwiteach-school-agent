import { type Gray, grayFromRgba } from './omr-image';
import { inflate, pdfPictures, pixelsToGray } from './pdf-images';

/**
 * Scanned sheets into grey images, in the browser: photos and scans
 * (JPEG, PNG, WebP) and the pictures inside scanned PDFs. Big photos are
 * scaled down to 2,400 pixels, plenty for 3.6 mm bubbles.
 */

export interface ScanPage {
  /** File name, with the page for PDFs. */
  name: string;
  gray: Gray;
  /** A small picture of the page for the review screen. */
  preview: string;
}

export type ScanFailure = { name: string; error: 'unsupported_pdf' | 'unreadable' };

const MAX_SIDE = 2400;
const PREVIEW_SIDE = 900;

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No canvas.');
  return { canvas, ctx };
}

function fromBitmap(name: string, bitmap: ImageBitmap): ScanPage {
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const { canvas, ctx } = canvasOf(w, h);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  const gray = grayFromRgba(ctx.getImageData(0, 0, w, h).data, w, h);
  const small = Math.min(1, PREVIEW_SIDE / Math.max(w, h));
  const preview = canvasOf(Math.round(w * small), Math.round(h * small));
  preview.ctx.drawImage(canvas, 0, 0, preview.canvas.width, preview.canvas.height);
  bitmap.close();
  return { name, gray, preview: preview.canvas.toDataURL('image/jpeg', 0.7) };
}

function fromGray(name: string, gray: Gray): ScanPage {
  const rgba = new Uint8ClampedArray(gray.width * gray.height * 4);
  gray.data.forEach((v, i) => {
    rgba.set([v, v, v, 255], i * 4);
  });
  const { canvas, ctx } = canvasOf(gray.width, gray.height);
  ctx.putImageData(new ImageData(rgba, gray.width, gray.height), 0, 0);
  const small = Math.min(1, PREVIEW_SIDE / Math.max(gray.width, gray.height));
  const preview = canvasOf(Math.round(gray.width * small), Math.round(gray.height * small));
  preview.ctx.drawImage(canvas, 0, 0, preview.canvas.width, preview.canvas.height);
  return { name, gray, preview: preview.canvas.toDataURL('image/jpeg', 0.7) };
}

async function pdfPages(file: File): Promise<(ScanPage | ScanFailure)[]> {
  const pictures = pdfPictures(new Uint8Array(await file.arrayBuffer()));
  if (pictures.length === 0) return [{ name: file.name, error: 'unsupported_pdf' }];
  const out: (ScanPage | ScanFailure)[] = [];
  for (const [i, pic] of pictures.entries()) {
    const name = `${file.name} · ${i + 1}`;
    try {
      if (pic.kind === 'jpeg') {
        const blob = new Blob([pic.data as BlobPart], { type: 'image/jpeg' });
        out.push(fromBitmap(name, await createImageBitmap(blob)));
      } else if (pic.kind === 'pixels') {
        const gray = pixelsToGray(pic, await inflate(pic.data));
        out.push(gray ? fromGray(name, gray) : { name, error: 'unsupported_pdf' });
      } else out.push({ name, error: 'unsupported_pdf' });
    } catch {
      out.push({ name, error: 'unreadable' });
    }
  }
  return out;
}

/** Each page of each file, one at a time so a big batch does not hold every photo at once. */
export async function* scanPages(files: readonly File[]): AsyncGenerator<ScanPage | ScanFailure> {
  for (const file of files) {
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      yield* await pdfPages(file);
      continue;
    }
    try {
      yield fromBitmap(file.name, await createImageBitmap(file));
    } catch {
      yield { name: file.name, error: 'unreadable' };
    }
  }
}

export const SCAN_ACCEPT = 'image/jpeg,image/png,image/webp,.pdf,application/pdf';
