import type { TenantDb } from '@kiwiteach/db';
import type { KbFile, KbFileType } from '@kiwiteach/shared';
import type { Bindings } from '../env';
import { ApiError } from '../errors';
import { errorFields, log } from '../log';
import { DOC_SIGNATURE, DOCX_SIGNATURE, startsWith } from './docx';
import { extractText } from './extract';

/** Knowledge files (decision 0024): rows, R2 keys and text extraction. */

export const FILE_COLUMNS = [
  'f.id',
  'f.kb_id',
  'f.chapter_id',
  'f.file_name',
  'f.content_type',
  'f.size_bytes',
  'f.file_key',
  'f.text_key',
  'f.text_chars',
  'f.status',
  'f.error',
  'f.created_at',
] as const;

interface FileRow {
  id: string;
  kb_id: string;
  chapter_id: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  text_chars: number;
  status: 'pending' | 'ready' | 'failed';
  error: string | null;
  created_at: number;
}

export function toKbFile(r: FileRow): KbFile {
  return {
    id: r.id,
    kbId: r.kb_id,
    chapterId: r.chapter_id,
    fileName: r.file_name,
    contentType: r.content_type,
    sizeBytes: r.size_bytes,
    status: r.status,
    textChars: r.text_chars,
    error: r.error,
    createdAt: r.created_at,
  };
}

export async function readFileRow(db: TenantDb, fileId: string) {
  const row = await db.query
    .selectFrom('kb_files as f')
    .select(FILE_COLUMNS)
    .where('f.id', '=', fileId)
    .executeTakeFirst();
  if (!row) throw new ApiError(404, 'kb_file_not_found', 'File not found.');
  return row;
}

export const fileKey = (kbId: string, id: string) => `knowledge/${kbId}/${id}`;
export const textKey = (kbId: string, id: string) => `knowledge/${kbId}/${id}.txt`;

/**
 * Reads the file's text into R2 and marks the row ready, or failed with a
 * short reason. Never throws: a file whose text cannot be read is kept.
 */
export async function extractInto(
  env: Bindings,
  db: TenantDb,
  row: { id: string; kb_id: string; file_name: string; content_type: string },
  bytes: ArrayBuffer,
): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  try {
    const text = await extractText(env, bytes, row.content_type as KbFileType, row.file_name);
    if (!text) throw new Error('No text found in the file.');
    const key = textKey(row.kb_id, row.id);
    await env.FILES.put(key, text, {
      httpMetadata: { contentType: 'text/plain; charset=utf-8' },
    });
    await db.query
      .updateTable('kb_files')
      .set({
        status: 'ready',
        text_key: key,
        text_chars: text.length,
        error: null,
        updated_at: now,
      })
      .where('id', '=', row.id)
      .execute();
  } catch (err) {
    log('warn', 'kb_extract_failed', errorFields(err));
    const reason = err instanceof Error ? err.message : 'Could not read the file.';
    await db.query
      .updateTable('kb_files')
      .set({ status: 'failed', error: reason.slice(0, 500) || 'failed', updated_at: now })
      .where('id', '=', row.id)
      .execute();
  }
}

/** True when the first bytes are what the type says (Word: zip or OLE; text: valid UTF-8, no NULs). */
export function sniffKbFile(type: KbFileType, bytes: Uint8Array): boolean {
  if (type === 'application/pdf') return startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]);
  // A .docx is a zip; an old .doc is an OLE compound file, as Word 97-2003 writes.
  if (type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return startsWith(bytes, DOCX_SIGNATURE);
  }
  if (type === 'application/msword') return startsWith(bytes, DOC_SIGNATURE);
  const head = bytes.subarray(0, 4096);
  if (head.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(
      head.subarray(0, lastCharEnd(head)),
    );
    return true;
  } catch {
    return false;
  }
}

/** Where the last complete UTF-8 character of a slice ends. */
function lastCharEnd(b: Uint8Array): number {
  let i = b.length;
  let back = 0;
  while (i > 0 && back < 4 && ((b[i - 1] ?? 0) & 0xc0) === 0x80) {
    i--;
    back++;
  }
  if (i === 0) return b.length;
  const lead = b[i - 1] ?? 0;
  const need = lead >= 0xf0 ? 3 : lead >= 0xe0 ? 2 : lead >= 0xc0 ? 1 : 0;
  return need > back ? i - 1 : b.length;
}
