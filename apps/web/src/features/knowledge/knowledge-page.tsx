import type { KnowledgeBase } from '@kiwiteach/shared';
import { BookOpen, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { BaseForm } from './base-form';
import { KbExplorer } from './kb-explorer';
import { ERROR, MUTED } from './ui';
import { useBases, useDeleteBase } from './use-knowledge';

/**
 * Admin → Knowledge (the old Knowledge and Knowledge explorer pages): the
 * collections, each tied to an exam and holding classes, subjects and
 * chapters, with the PDF and text files the AI reads for each chapter.
 */
export function AdminKnowledge() {
  const bases = useBases();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = bases.data?.bases.find((b) => b.id === openId);
  if (open) return <KbExplorer base={open} onBack={() => setOpenId(null)} />;
  return (
    <div className="grid min-w-0 gap-4">
      <Card title={t('kb.create')}>
        <p className={MUTED}>{t('kb.about')}</p>
        <BaseForm />
      </Card>
      <Card title={t('kb.list')}>
        {bases.isPending && <p className={MUTED}>{t('common.loading')}</p>}
        {bases.isError && <p className={ERROR}>{failureText(bases.error)}</p>}
        {bases.data?.bases.length === 0 && <p className={MUTED}>{t('kb.none')}</p>}
        <ul className="grid gap-2">
          {bases.data?.bases.map((b) => (
            <BaseRow key={b.id} base={b} onOpen={() => setOpenId(b.id)} />
          ))}
        </ul>
      </Card>
    </div>
  );
}

function BaseRow({ base, onOpen }: { base: KnowledgeBase; onOpen: () => void }) {
  const remove = useDeleteBase();
  const [editing, setEditing] = useState(false);
  const error = failureText(remove.error);
  return (
    <li className="grid gap-2 rounded-xl border border-kiwi-border p-3">
      <div className="flex flex-wrap items-center gap-3">
        <BookOpen aria-hidden="true" className="size-5 shrink-0 text-kiwi-muted" />
        <button type="button" onClick={onOpen} className="grid min-w-0 flex-1 text-left">
          <span className="truncate font-medium">
            {base.name}
            {base.exam && <span className="ml-2 text-kiwi-muted text-xs">{base.exam}</span>}
          </span>
          <span className="text-kiwi-muted text-xs">
            {t('kb.counts', {
              chapters: base.chapterCount,
              files: base.fileCount,
              questions: base.questionCount,
            })}
            {base.isCatalog && ` · ${t('kb.catalog')}`}
          </span>
        </button>
        <button type="button" className={LIGHT_BUTTON} onClick={() => setEditing((v) => !v)}>
          {t('kb.edit')}
        </button>
        <button
          type="button"
          className={`${LIGHT_BUTTON} text-rose-600`}
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm(t('kb.confirmDelete', { name: base.name }))) remove.mutate(base.id);
          }}
        >
          {t('kb.delete')}
        </button>
        <button type="button" className={LIGHT_BUTTON} onClick={onOpen}>
          {t('kb.open')}
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </div>
      {editing && <BaseForm base={base} onDone={() => setEditing(false)} />}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </li>
  );
}
