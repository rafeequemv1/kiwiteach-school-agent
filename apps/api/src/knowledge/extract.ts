import { KB_TEXT_MAX_CHARS, type KbFileType } from '@kiwiteach/shared';
import type { Bindings } from '../env';

/**
 * Reads the text of an uploaded knowledge file (decision 0024): text files
 * as they are, PDFs through Workers AI document conversion (toMarkdown). With
 * the fake model (tests, smoke) PDFs are read by `pdfLiteralText`, which
 * finds the text of simple, uncompressed PDFs only.
 */

export async function extractText(
  env: Bindings,
  bytes: ArrayBuffer,
  type: KbFileType,
  fileName: string,
): Promise<string> {
  if (type !== 'application/pdf') return tidy(new TextDecoder().decode(bytes));
  if (env.AI_FAKE === '1' && env.APP_ENV !== 'production') {
    return tidy(pdfLiteralText(new Uint8Array(bytes)));
  }
  const result = await env.AI.toMarkdown({
    name: fileName.toLowerCase().endsWith('.pdf') ? fileName : `${fileName}.pdf`,
    blob: new Blob([bytes], { type }),
  });
  if (result.format === 'error') throw new Error(result.error.slice(0, 300));
  return tidy(result.data);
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
