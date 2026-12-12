import type { Material } from '@kiwiteach/shared';
import { type ReactNode, useState } from 'react';
import { t } from '../../../i18n';
import { LIGHT_BUTTON } from '../../../workspace';
import { MathText } from '../math';
import { fileSize } from './use-materials';

/** One study material: its kind, title and details, and how to open it. */
export function MaterialItem({
  material: m,
  fileUrl,
  children,
}: {
  material: Material;
  /** Where its file downloads from (PDFs and images). */
  fileUrl: string;
  /** Extra buttons (the operators' edit and delete). */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const details = [
    t(`materials.kind.${m.kind}`),
    m.chapterName ?? t('materials.wholeCollection'),
    fileSize(m.sizeBytes),
  ].filter(Boolean);
  return (
    <li className="grid gap-2 rounded-md border border-kiwi-border bg-kiwi-surface p-3 text-sm">
      <div className="flex flex-wrap items-start gap-2">
        <span className="grid min-w-0 flex-1 basis-56 gap-0.5">
          <span className="font-medium text-kiwi-text">{m.title}</span>
          <span className="text-kiwi-muted text-xs">{details.join(' · ')}</span>
          {m.description && <span className="text-kiwi-text-2 text-xs">{m.description}</span>}
        </span>
        {(m.kind === 'pdf' || m.kind === 'image') && (
          <a className={LIGHT_BUTTON} href={fileUrl} download={m.fileName ?? true}>
            {t('materials.download')}
          </a>
        )}
        {m.kind === 'link' && m.url && (
          <a className={LIGHT_BUTTON} href={m.url} target="_blank" rel="noopener noreferrer">
            {t('materials.openLink')}
          </a>
        )}
        {m.kind === 'note' && (
          <button
            type="button"
            className={LIGHT_BUTTON}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? t('materials.hideNote') : t('materials.readNote')}
          </button>
        )}
        {children}
      </div>
      {m.kind === 'note' && open && m.body && (
        <div className="whitespace-pre-wrap rounded-md bg-kiwi-hover p-3 text-kiwi-text">
          <MathText text={m.body} />
        </div>
      )}
    </li>
  );
}
