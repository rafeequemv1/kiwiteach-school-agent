import type { KbFile } from '@kiwiteach/shared';
import { useRef, useState } from 'react';
import { t } from '../../i18n';
import { LIGHT_BUTTON } from '../../workspace';
import { ConfirmDelete } from '../admin/admin-kit';
import { fileSize } from '../question-bank/materials/use-materials';
import { failureText } from '../review/errors';
import { ERROR, MUTED } from './ui';
import {
  kbFileDownloadUrl,
  useDeleteKbFile,
  useExtractKbFile,
  useKbFiles,
  useKbFileText,
  useUploadKbFile,
} from './use-knowledge';

const ACCEPT = [
  '.pdf,.txt,.md,.docx,.doc,application/pdf,text/plain,text/markdown',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword',
].join(',');

/** A chapter's context files: upload, read the extracted text, re-read, delete. */
export function ChapterFiles({ kbId, chapterId }: { kbId: string; chapterId: string }) {
  const files = useKbFiles(kbId, chapterId);
  const upload = useUploadKbFile();
  const input = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState(0);

  async function send(list: FileList | null) {
    const picked = [...(list ?? [])];
    setQueue(picked.length);
    for (const file of picked) {
      await upload.mutateAsync({ kbId, chapterId, file }).catch(() => undefined);
      setQueue((n) => n - 1);
    }
    if (input.current) input.current.value = '';
  }

  return (
    <div className="grid gap-3">
      <p className={MUTED}>{t('kb.filesHint')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          aria-label={t('kb.upload')}
          className="text-sm"
          disabled={upload.isPending}
          onChange={(e) => void send(e.target.files)}
        />
        {queue > 0 && <span className={MUTED}>{t('kb.uploading', { count: queue })}</span>}
      </div>
      {upload.error && (
        <p role="alert" className={ERROR}>
          {failureText(upload.error)}
        </p>
      )}
      {files.isPending && <p className={MUTED}>{t('common.loading')}</p>}
      {files.data?.files.length === 0 && <p className={MUTED}>{t('kb.noFiles')}</p>}
      <ul className="grid gap-2">
        {files.data?.files.map((f) => (
          <FileRow key={f.id} file={f} />
        ))}
      </ul>
    </div>
  );
}

function FileRow({ file }: { file: KbFile }) {
  const extract = useExtractKbFile();
  const remove = useDeleteKbFile();
  const [shown, setShown] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const text = useKbFileText(shown ? file.id : null);
  const status =
    file.status === 'ready'
      ? t('kb.fileReady', { chars: file.textChars.toLocaleString() })
      : t(file.status === 'failed' ? 'kb.fileFailed' : 'kb.filePending');
  return (
    <li className="grid gap-2 rounded-lg border border-kiwi-border p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={kbFileDownloadUrl(file.id)}
          className="min-w-0 flex-1 truncate font-medium text-sm hover:underline"
        >
          {file.fileName}
        </a>
        <span className="text-kiwi-muted text-xs">
          {fileSize(file.sizeBytes)} · {status}
        </span>
        {file.status === 'ready' && (
          <button type="button" className={LIGHT_BUTTON} onClick={() => setShown((v) => !v)}>
            {t(shown ? 'kb.hideText' : 'kb.showText')}
          </button>
        )}
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={extract.isPending}
          onClick={() => extract.mutate(file.id)}
        >
          {t(extract.isPending ? 'kb.reading' : 'kb.readAgain')}
        </button>
        <button
          type="button"
          className={`${LIGHT_BUTTON} text-rose-600`}
          disabled={remove.isPending}
          onClick={() => {
            remove.reset();
            setConfirming(true);
          }}
        >
          {t('kb.delete')}
        </button>
      </div>
      {confirming && (
        <ConfirmDelete
          name={file.fileName}
          kind={t('adminUi.kind.file')}
          busy={remove.isPending}
          error={failureText(remove.error)}
          onClose={() => setConfirming(false)}
          onConfirm={() => remove.mutate(file.id, { onSuccess: () => setConfirming(false) })}
        />
      )}
      {file.error && <p className="text-kiwi-danger text-xs">{file.error}</p>}
      {shown && (
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-kiwi-surface-muted p-2 text-xs">
          {text.data?.text ?? t('common.loading')}
          {text.data?.truncated && `\n\n${t('kb.textTruncated', { chars: text.data.chars })}`}
        </pre>
      )}
    </li>
  );
}
