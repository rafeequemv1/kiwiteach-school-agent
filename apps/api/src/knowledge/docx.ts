/**
 * The text of a Word (.docx) file without a library: a .docx is a zip, and
 * its text is in word/document.xml. Used when Workers AI document conversion
 * fails or is not available (the fake model in tests). Reads stored and
 * deflated entries only (what Word writes); no encryption, no zip64.
 */

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const LOCAL_HEADER = 0x04034b50;
/** word/document.xml larger than this (unpacked) is not read. */
const MAX_XML_BYTES = 40 * 1024 * 1024;

export const DOCX_SIGNATURE = [0x50, 0x4b, 0x03, 0x04] as const;
export const DOC_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const;

export const startsWith = (b: Uint8Array, sig: readonly number[]) =>
  sig.every((x, i) => b[i] === x);

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([new Uint8Array(data)])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const out = new Uint8Array(await new Response(stream).arrayBuffer());
  if (out.byteLength > MAX_XML_BYTES) throw new Error('The Word file is too large to read.');
  return out;
}

/** The bytes of one entry of a zip, or null when it is not there. */
export async function zipEntry(buffer: ArrayBuffer, wanted: string): Promise<Uint8Array | null> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (view.getUint32(i, true) === END_OF_DIRECTORY) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('This is not a Word file.');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const names = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== DIRECTORY_ENTRY) {
      throw new Error('The Word file is damaged.');
    }
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const skip = nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = names.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + skip;
    if (name !== wanted) continue;
    if (local + 30 > bytes.length || view.getUint32(local, true) !== LOCAL_HEADER) {
      throw new Error('The Word file is damaged.');
    }
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    if (method === 0) return data;
    if (method === 8) return inflate(data);
    throw new Error('The Word file uses a compression that cannot be read.');
  }
  return null;
}

/** XML text with its entities decoded. */
export function xmlText(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    const lower = e.toLowerCase();
    try {
      if (lower.startsWith('#x')) return String.fromCodePoint(Number.parseInt(lower.slice(2), 16));
      if (lower.startsWith('#')) return String.fromCodePoint(Number.parseInt(lower.slice(1), 10));
    } catch {
      return '';
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[lower] ?? '';
  });
}

/** One line per paragraph; tabs and breaks kept; equations as their plain text. */
export function documentText(xml: string): string {
  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? xml;
  const lines: string[] = [];
  for (const p of body.matchAll(/<w:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:p>)/g)) {
    let line = '';
    for (const piece of (p[1] ?? '').matchAll(
      /<(w|m):t(?:\s[^>]*)?>([\s\S]*?)<\/\1:t>|<w:(tab|br|cr)\b[^>]*\/>/g,
    )) {
      if (piece[3] === 'tab') line += '\t';
      else if (piece[3]) line += '\n';
      else line += xmlText(piece[2] ?? '');
    }
    lines.push(line);
  }
  return lines.join('\n');
}

/** The text of a .docx; throws when the file is not one. */
export async function docxText(buffer: ArrayBuffer): Promise<string> {
  const xml = await zipEntry(buffer, 'word/document.xml');
  if (!xml) throw new Error('This is not a Word document.');
  return documentText(new TextDecoder('utf-8').decode(xml));
}
