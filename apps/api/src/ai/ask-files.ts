import { type AttachmentRow, attachmentContext, earlierFilesNote } from './attachments';
import { readMeta } from './chat-db';
import type { Turn } from './model';

/**
 * Files on a chat question (ai/attachments.ts): their text goes with this
 * question only, after it in the same user turn, fenced as material from the
 * files. Files from earlier questions are named, by id, so the model can
 * still draft questions from them.
 */
export function withFiles(
  turns: Turn[],
  files: readonly AttachmentRow[],
  earlier: readonly { id: string; name: string }[],
): void {
  const parts = [attachmentContext(files), earlierFilesNote(earlier)].filter(Boolean);
  if (parts.length === 0) return;
  const last = turns.findLastIndex((t) => t.role === 'user');
  const turn = turns[last];
  if (!turn) return;
  turns[last] = { ...turn, content: `${turn.content}\n\n${parts.join('\n\n')}` };
}

/** Files named on earlier questions in the chat (newest first), not attached again now. */
export function earlierFiles(
  history: readonly { role: string; meta: string | null }[],
  now: readonly { id: string }[],
): { id: string; name: string }[] {
  const seen = new Set(now.map((f) => f.id));
  const out: { id: string; name: string }[] = [];
  for (const m of history) {
    if (m.role !== 'user') continue;
    for (const f of readMeta(m.meta)?.files ?? []) {
      if (seen.has(f.id)) continue;
      seen.add(f.id);
      out.push(f);
    }
  }
  return out.slice(0, 5);
}
