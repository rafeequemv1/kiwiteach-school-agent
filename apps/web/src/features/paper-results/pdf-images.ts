import type { Gray } from './omr-image';

/**
 * Pages of a scanned PDF without a PDF library: a scanner's PDF holds one
 * picture per page, as a JPEG (DCTDecode) or as zlib-packed pixels
 * (FlateDecode), which the browser can open on its own. PDFs whose pages are
 * drawn rather than pictured, or packed as CCITT or JBIG2, are not read.
 */

export type PdfPicture =
  | { kind: 'jpeg'; data: Uint8Array }
  | {
      kind: 'pixels';
      width: number;
      height: number;
      bits: number;
      predictor: number;
      invert: boolean;
      data: Uint8Array;
    }
  | { kind: 'unsupported'; filter: string };

/** Pictures smaller than this on both sides are logos, not pages. */
const MIN_PAGE_SIDE = 300;

const num = (dict: string, key: string): number | null => {
  const m = new RegExp(`/${key}\\s+(\\d+)(?!\\s+\\d+\\s+R)`).exec(dict);
  return m ? Number(m[1]) : null;
};

/** Every page-sized picture in the file, in the order they appear. */
export function pdfPictures(bytes: Uint8Array): PdfPicture[] {
  // windows-1252 keeps one character per byte, so string offsets are byte offsets.
  const text = new TextDecoder('windows-1252').decode(bytes);
  const out: PdfPicture[] = [];
  const streams = /<<((?:[^<>]|<<(?:[^<>]|<<[^<>]*>>)*>>)*)>>\s*stream\r?\n/g;
  for (let m = streams.exec(text); m; m = streams.exec(text)) {
    const dict = m[1] ?? '';
    if (!/\/Subtype\s*\/Image\b/.test(dict)) continue;
    const start = m.index + m[0].length;
    const length = num(dict, 'Length');
    let end =
      length !== null && text.startsWith('endstream', skipSpace(text, start + length))
        ? start + length
        : text.indexOf('endstream', start);
    if (end < 0) break;
    if (end !== start + (length ?? -1)) {
      // Found by searching: drop the end-of-line before "endstream".
      if (text[end - 1] === '\n') end -= 1;
      if (text[end - 1] === '\r') end -= 1;
    }
    streams.lastIndex = end;
    const width = num(dict, 'Width') ?? 0;
    const height = num(dict, 'Height') ?? 0;
    if (width < MIN_PAGE_SIDE && height < MIN_PAGE_SIDE) continue;
    const filter = /\/Filter\s*\[?\s*\/(\w+)/.exec(dict)?.[1] ?? 'None';
    const data = bytes.subarray(start, end);
    if (filter === 'DCTDecode') out.push({ kind: 'jpeg', data });
    else if (filter === 'FlateDecode') {
      out.push({
        kind: 'pixels',
        width,
        height,
        bits: num(dict, 'BitsPerComponent') ?? 8,
        predictor: num(dict, 'Predictor') ?? 1,
        invert: /\/Decode\s*\[\s*1(\.0)?\s+0/.test(dict),
        data,
      });
    } else out.push({ kind: 'unsupported', filter });
  }
  return out;
}

function skipSpace(text: string, at: number): number {
  let i = at;
  while (i < text.length && /\s/.test(text[i] as string)) i += 1;
  return i;
}

/** Undoes PNG row filters (PDF predictors 10 to 15): each row starts with its filter byte. */
export function unpredict(data: Uint8Array, rowBytes: number, pixelBytes: number): Uint8Array {
  const rows = Math.floor(data.length / (rowBytes + 1));
  const out = new Uint8Array(rows * rowBytes);
  for (let r = 0; r < rows; r += 1) {
    const type = data[r * (rowBytes + 1)] ?? 0;
    const src = r * (rowBytes + 1) + 1;
    const at = r * rowBytes;
    for (let i = 0; i < rowBytes; i += 1) {
      const raw = data[src + i] ?? 0;
      const left = i >= pixelBytes ? (out[at + i - pixelBytes] ?? 0) : 0;
      const up = r > 0 ? (out[at - rowBytes + i] ?? 0) : 0;
      const upLeft = r > 0 && i >= pixelBytes ? (out[at - rowBytes + i - pixelBytes] ?? 0) : 0;
      let value = raw;
      if (type === 1) value = raw + left;
      else if (type === 2) value = raw + up;
      else if (type === 3) value = raw + ((left + up) >> 1);
      else if (type === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        value = raw + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft);
      }
      out[at + i] = value & 0xff;
    }
  }
  return out;
}

/** Grey pixels from unpacked picture bytes; the number of colours is worked out from the size. */
export function pixelsToGray(
  pic: Extract<PdfPicture, { kind: 'pixels' }>,
  unpacked: Uint8Array,
): Gray | null {
  const { width, height, bits } = pic;
  const predicted = pic.predictor >= 10;
  const rowWithFilter = unpacked.length / height;
  const rowBytes = predicted ? rowWithFilter - 1 : rowWithFilter;
  const colors = Math.round((rowBytes * 8) / (width * bits));
  if (![1, 3, 4].includes(colors) || (bits !== 8 && !(bits === 1 && colors === 1))) return null;
  const exactRow = Math.ceil((width * colors * bits) / 8);
  const rows = predicted
    ? unpredict(unpacked, exactRow, Math.max(1, (colors * bits) >> 3))
    : unpacked;
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * exactRow;
    for (let x = 0; x < width; x += 1) {
      let v: number;
      if (bits === 1) v = (rows[row + (x >> 3)] ?? 0) & (0x80 >> (x & 7)) ? 255 : 0;
      else if (colors === 1) v = rows[row + x] ?? 0;
      else if (colors === 3) {
        const p = row + x * 3;
        v = ((rows[p] ?? 0) * 77 + (rows[p + 1] ?? 0) * 150 + (rows[p + 2] ?? 0) * 29) >> 8;
      } else {
        const p = row + x * 4;
        const ink = (rows[p] ?? 0) * 0.3 + (rows[p + 1] ?? 0) * 0.59 + (rows[p + 2] ?? 0) * 0.11;
        v = 255 - Math.min(255, ink + (rows[p + 3] ?? 0));
      }
      data[y * width + x] = pic.invert ? 255 - v : v;
    }
  }
  return { width, height, data };
}

export async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
