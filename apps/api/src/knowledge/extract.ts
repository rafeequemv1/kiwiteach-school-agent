import { KB_TEXT_MAX_CHARS, type KbFileType } from '@kiwiteach/shared';
import { docTextRuns } from '../ai/csv';
import type { Bindings } from '../env';
import { docxText } from './docx';

/**
 * Reads the text of an uploaded knowledge file (decision 0024): text files
 * as they are, PDFs and Word files through Workers AI document conversion
 * (toMarkdown). A .docx that conversion cannot read (and every .docx with the
 * fake model) is unzipped here and its word/document.xml read; an old .doc
 * falls back to its own text runs. With the fake model (tests, smoke) PDFs
 * are read by `pdfLiteralText`, which finds the text of simple, uncompressed
 * PDFs only.
 */

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const DOC = 'application/msword';
const EXTENSION: Partial<Record<KbFileType, string>> = {
  'application/pdf': '.pdf',
  [DOCX]: '.docx',
  [DOC]: '.doc',
};

export async function extractText(
  env: Bindings,
  bytes: ArrayBuffer,
  type: KbFileType,
  fileName: string,
): Promise<string> {
  const ext = EXTENSION[type];
  if (!ext) return tidy(new TextDecoder().decode(bytes));
  const fake = env.AI_FAKE === '1' && env.APP_ENV !== 'production';
  if (fake) return tidy(await localText(bytes, type));
  let converted = '';
  let failure: string | null = null;
  try {
    const result = await env.AI.toMarkdown({
      name: fileName.toLowerCase().endsWith(ext) ? fileName : `${fileName}${ext}`,
      blob: new Blob([bytes], { type }),
    });
    if (result.format === 'error') failure = result.error.slice(0, 300);
    else converted = result.data;
  } catch (err) {
    failure = err instanceof Error ? err.message.slice(0, 300) : 'Conversion failed.';
  }
  if (converted.trim() || type === 'application/pdf') {
    if (failure) throw new Error(failure);
    return tidy(converted);
  }
  // Word files the conversion could not read: read them here instead.
  return tidy(await localText(bytes, type));
}

/** Text read in the Worker, with no model: PDF literals, docx XML, doc text runs. */
async function localText(bytes: ArrayBuffer, type: KbFileType): Promise<string> {
  if (type === DOCX) return docxText(bytes);
  if (type === DOC) return docTextRuns(new Uint8Array(bytes));
  return pdfLiteralText(new Uint8Array(bytes));
}

/** The strings shown with Tj/TJ in a PDF's uncompressed content streams. */
export function pdfLiteralText(bytes: Uint8Array): string {
  const raw = new TextDecoder('latin1').decode(bytes);
  const parts: string[] = [];
  for (const m of raw.matchAll(/\(((?:\\.|[^\\)])*)\)\s*T[jJ]/g)) {
    parts.push((m[1] ?? '').replace(/\\([()\\])/g, '$1').replace(/\\n/g, '\n'));
  }
  return parts.join('\n');
}

/** Normal line ends, no runs of blank lines, at most KB_TEXT_MAX_CHARS. */
export function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, KB_TEXT_MAX_CHARS);
}
