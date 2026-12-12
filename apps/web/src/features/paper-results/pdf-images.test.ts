import { describe, expect, it } from 'vitest';
import { inflate, pdfPictures, pixelsToGray, unpredict } from './pdf-images';

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const ascii = (s: string) => new TextEncoder().encode(s);
const join = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

describe('pictures in a scanned PDF', () => {
  it('finds page pictures, skips logos, and unpacks grey pixels with PNG rows', async () => {
    const width = 320;
    const height = 310;
    // Each row: filter 2 (up) after the first; a dark square in the middle.
    const raw = new Uint8Array((width + 1) * height);
    for (let y = 0; y < height; y += 1) {
      raw[y * (width + 1)] = y === 0 ? 0 : 2;
      for (let x = 0; x < width; x += 1) {
        const v = x > 100 && x < 200 && y > 100 && y < 200 ? 20 : 230;
        const prev = x > 100 && x < 200 && y - 1 > 100 && y - 1 < 200 ? 20 : 230;
        raw[y * (width + 1) + 1 + x] = y === 0 ? v : (v - prev) & 0xff;
      }
    }
    const packed = await deflate(raw);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const pdf = join([
      ascii('%PDF-1.4\n1 0 obj\n<< /Type /XObject /Subtype /Image /Width 40 /Height 40 '),
      ascii('/Filter /DCTDecode /Length 4 >>\nstream\n'),
      jpeg,
      ascii('\nendstream\nendobj\n2 0 obj\n<< /Type /XObject /Subtype /Image /Width 320 '),
      ascii('/Height 310 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode '),
      ascii(`/DecodeParms << /Predictor 15 /Columns 320 >> /Length ${packed.length} >>\nstream\n`),
      packed,
      ascii('\nendstream\nendobj\n3 0 obj\n<< /Subtype /Image /Width 2000 /Height 3000 '),
      ascii('/Filter [/DCTDecode] /Length 5 0 R >>\nstream\n'),
      jpeg,
      ascii('\nendstream\nendobj\n4 0 obj\n<< /Subtype /Image /Width 2000 /Height 3000 '),
      ascii('/Filter /JBIG2Decode /Length 2 >>\nstream\nxx\nendstream\nendobj\n%%EOF'),
    ]);
    const pictures = pdfPictures(pdf);
    expect(pictures.map((p) => p.kind)).toEqual(['pixels', 'jpeg', 'unsupported']);
    expect(pictures[1]).toEqual({ kind: 'jpeg', data: jpeg });
    const pixels = pictures[0];
    if (pixels?.kind !== 'pixels') throw new Error('expected pixels');
    const gray = pixelsToGray(pixels, await inflate(pixels.data));
    expect(gray?.width).toBe(320);
    expect(gray?.data[150 * width + 150]).toBe(20);
    expect(gray?.data[50 * width + 50]).toBe(230);
  });

  it('undoes Paeth and average rows', () => {
    // Two rows of two one-byte pixels: [10, 20] then [30, 40].
    const sub = unpredict(new Uint8Array([1, 10, 10, 3, 25, 15]), 2, 1);
    expect([...sub]).toEqual([10, 20, 30, 40]);
    const paeth = unpredict(new Uint8Array([0, 10, 20, 4, 20, 10]), 2, 1);
    expect([...paeth]).toEqual([10, 20, 30, 40]);
  });
});
