import {
  AI_ATTACHMENT_MAX_BYTES,
  AI_ATTACHMENT_TYPES,
  AI_ATTACHMENT_UPLOAD_PATH,
  AiAttachmentResponse,
  ApiCallError,
  CSV_TYPE,
  DOC_TYPE,
  DOCX_TYPE,
  MAX_QUESTION_FILES,
  routes,
} from '@kiwiteach/shared';
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { failureText } from '../../review/errors';
import { GLYPHS, Glyph } from './glyphs';

/**
 * Files on a chat question: the paperclip, drag and drop, and the chips
 * above the box. Each file uploads as soon as it is picked (the server reads
 * its text then); the question carries the ids of those that are ready.
 */

export interface PendingFile {
  key: string;
  name: string;
  status: 'uploading' | 'ready' | 'failed';
  id: string | null;
  error: string | null;
}

/** The type to send: the browser's, or one guessed from the name (.csv, .doc, .md, .txt, .docx). */
function typeOf(file: File): string {
  const name = file.name.toLowerCase();
  // Windows often calls a CSV "application/vnd.ms-excel"; the name says what it is.
  if (name.endsWith('.csv')) return CSV_TYPE;
  if (name.endsWith('.doc')) return DOC_TYPE;
  if (file.type && file.type !== 'application/octet-stream') return file.type;
  if (name.endsWith('.md')) return 'text/markdown';
  if (name.endsWith('.txt')) return 'text/plain';
  if (name.endsWith('.docx')) return DOCX_TYPE;
  if (name.endsWith('.pdf')) return 'application/pdf';
  return file.type;
}

async function upload(schoolId: string, file: File, type: string) {
  const path = AI_ATTACHMENT_UPLOAD_PATH.replace(':schoolId', schoolId);
  const res = await fetch(`${path}?${new URLSearchParams({ fileName: file.name.slice(0, 200) })}`, {
    method: 'POST',
    headers: { 'content-type': type },
    body: file,
    credentials: 'same-origin',
  });
  const body = (await res.json().catch(() => null)) as {
    error?: { code: string; message: string };
  } | null;
  if (!res.ok) {
    throw new ApiCallError(res.status, body?.error?.code ?? 'error', body?.error?.message ?? '');
  }
  return AiAttachmentResponse.parse(body).attachment;
}

export function useAttachments(schoolId: string) {
  const [files, setFiles] = useState<PendingFile[]>([]);
  const update = (key: string, patch: Partial<PendingFile>) =>
    setFiles((list) => list.map((f) => (f.key === key ? { ...f, ...patch } : f)));

  function add(picked: Iterable<File>) {
    const room = MAX_QUESTION_FILES - files.length;
    [...picked].slice(0, Math.max(0, room)).forEach((file, i) => {
      const key = `${Date.now()}-${i}-${file.name}`;
      const type = typeOf(file);
      const bad = !(AI_ATTACHMENT_TYPES as readonly string[]).includes(type)
        ? t('error.file_type')
        : file.size > AI_ATTACHMENT_MAX_BYTES
          ? t('error.file_too_large')
          : null;
      setFiles((list) => [
        ...list,
        { key, name: file.name, status: bad ? 'failed' : 'uploading', id: null, error: bad },
      ]);
      if (bad) return;
      upload(schoolId, file, type).then(
        (a) =>
          update(key, {
            id: a.id,
            status: a.status,
            error: a.status === 'failed' ? (a.error ?? t('agentFiles.unreadable')) : null,
          }),
        (err: unknown) => update(key, { status: 'failed', error: failureText(err) }),
      );
    });
  }

  function remove(key: string) {
    const gone = files.find((f) => f.key === key);
    setFiles((list) => list.filter((f) => f.key !== key));
    if (gone?.id) {
      void api(routes.aiAttachmentDelete, {
        params: { schoolId, attachmentId: gone.id },
      }).catch(() => undefined);
    }
  }

  const ready = files.filter((f) => f.status === 'ready' && f.id);
  return {
    files,
    add,
    remove,
    /** After sending: the chips go; the files stay on the server for the chat. */
    clear: () => setFiles([]),
    ids: ready.map((f) => f.id as string),
    names: ready.map((f) => ({ id: f.id as string, name: f.name })),
    uploading: files.some((f) => f.status === 'uploading'),
    full: files.length >= MAX_QUESTION_FILES,
  };
}

export type Attachments = ReturnType<typeof useAttachments>;

/** Handlers that let files be dropped on the composer. */
export function useFileDrop(attachments: Attachments) {
  const [over, setOver] = useState(false);
  return {
    over,
    props: {
      onDragOver: (e: DragEvent) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: DragEvent) => {
        if (e.dataTransfer.files.length === 0) return;
        e.preventDefault();
        setOver(false);
        attachments.add(e.dataTransfer.files);
      },
    },
  };
}

/** The paperclip: opens the file picker. */
export function AttachButton({ attachments, round }: { attachments: Attachments; round: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        aria-label={t('agentFiles.attach')}
        title={t('agentFiles.attachHint')}
        disabled={attachments.full}
        onClick={() => input.current?.click()}
        className={`flex size-7 pointer-coarse:size-9 shrink-0 items-center justify-center text-kiwi-faint transition-colors hover:bg-kiwi-hover hover:text-kiwi-text disabled:opacity-40 ${round}`}
      >
        <Glyph size={15} strokeWidth={2}>
          {GLYPHS.clip}
        </Glyph>
      </button>
      <input
        ref={input}
        id="chat-file-input"
        type="file"
        multiple
        hidden
        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.docx,.doc"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (e.target.files) attachments.add(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );
}

/** Opens the file picker from elsewhere (the + menu). */
export const pickFiles = () => document.getElementById('chat-file-input')?.click();

/** The chosen files above the box, with their state and a remove button. */
export function FileChips({ attachments }: { attachments: Attachments }) {
  if (attachments.files.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5 px-1" aria-label={t('agentFiles.list')}>
      {attachments.files.map((f) => (
        <li
          key={f.key}
          title={f.error ?? f.name}
          className={`inline-flex max-w-[16rem] items-center gap-1 rounded-lg border px-2 py-1 text-[11px] ${f.status === 'failed' ? 'border-kiwi-danger/40 text-kiwi-danger' : 'border-kiwi-border text-kiwi-text-2'}`}
        >
          <Glyph size={11}>{GLYPHS.clip}</Glyph>
          <span className="min-w-0 truncate font-medium">{f.name}</span>
          <span className="shrink-0 text-kiwi-faint">
            {f.status === 'uploading'
              ? t('agentFiles.reading')
              : f.status === 'failed'
                ? t('agentFiles.failed')
                : null}
          </span>
          <button
            type="button"
            onClick={() => attachments.remove(f.key)}
            aria-label={t('agentFiles.remove', { name: f.name })}
            className="-mr-1 rounded p-0.5 hover:bg-kiwi-hover"
          >
            <Glyph size={10} strokeWidth={2.5}>
              {GLYPHS.x}
            </Glyph>
          </button>
        </li>
      ))}
    </ul>
  );
}
