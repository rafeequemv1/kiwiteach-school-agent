import { routes, type SyllabusChapter } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { Button, CenteredMessage } from '../../../ui';
import { DARK_BUTTON, LIGHT_BUTTON, Panel } from '../../../workspace';
import { failureText } from '../../review/errors';
import { ChapterConcepts } from './syllabus-concepts';
import { ChapterTopics, Rename } from './syllabus-topics';
import { moved, SMALL } from './syllabus-util';
import { useSyllabus, useSyllabusChange } from './use-content';

const BOX = 'h-8 rounded-md border border-kiwi-border bg-kiwi-surface px-2 text-sm';
/**
 * The syllabus of a collection (the old Syllabus manager): chapters by class
 * and subject, in order, each with its topics. Teachers' chapter pickers and
 * the test creator read the same chapters.
 */
export function SyllabusPanel({ kbId }: { kbId: string }) {
  const syllabus = useSyllabus(kbId);
  if (syllabus.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (syllabus.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('admin.loadFailed')}
          <Button onClick={() => syllabus.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const groups = new Map<string, SyllabusChapter[]>();
  for (const ch of syllabus.data.chapters) {
    const key = `${ch.className ?? '—'} · ${ch.subjectName ?? '—'}`;
    groups.set(key, [...(groups.get(key) ?? []), ch]);
  }
  return (
    <div className="grid gap-4">
      <NewChapter kbId={kbId} chapters={syllabus.data.chapters} />
      {[...groups].map(([name, chapters]) => (
        <SubjectChapters key={name} title={name} chapters={chapters} />
      ))}
    </div>
  );
}

function NewChapter({ kbId, chapters }: { kbId: string; chapters: SyllabusChapter[] }) {
  const [f, setF] = useState({ className: '', subjectName: '', name: '' });
  const add = useSyllabusChange((body: typeof f) =>
    api(routes.createChapter, { body: { kbId, ...body } }),
  );
  const distinct = (values: (string | null)[]) => [...new Set(values.filter(Boolean))] as string[];
  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate(f, { onSuccess: () => setF((old) => ({ ...old, name: '' })) });
  }
  return (
    <form
      onSubmit={submit}
      className="flex flex-wrap items-end gap-2"
      aria-label={t('syllabus.add')}
    >
      {(['className', 'subjectName', 'name'] as const).map((key) => (
        <label key={key} className="grid gap-1 text-kiwi-muted text-xs">
          {t(`syllabus.field.${key}`)}
          <input
            className={BOX}
            list={key === 'name' ? undefined : `syllabus-${key}`}
            value={f[key]}
            onChange={(e) => setF({ ...f, [key]: e.target.value })}
          />
        </label>
      ))}
      <datalist id="syllabus-className">
        {distinct(chapters.map((c) => c.className)).map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <datalist id="syllabus-subjectName">
        {distinct(chapters.map((c) => c.subjectName)).map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <button
        type="submit"
        className={DARK_BUTTON}
        disabled={add.isPending || !f.className.trim() || !f.subjectName.trim() || !f.name.trim()}
      >
        {t('syllabus.add')}
      </button>
      {add.error && <p className="text-rose-600 text-sm">{failureText(add.error)}</p>}
    </form>
  );
}

function SubjectChapters({ title, chapters }: { title: string; chapters: SyllabusChapter[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [concepts, setConcepts] = useState<string | null>(null);
  const reorder = useSyllabusChange((ids: string[]) =>
    api(routes.reorderChapters, { body: { ids } }),
  );
  const rename = useSyllabusChange(({ id, name }: { id: string; name: string }) =>
    api(routes.renameChapter, { params: { chapterId: id }, body: { name } }),
  );
  const ids = chapters.map((c) => c.id);
  return (
    <Panel title={title}>
      <ol className="divide-y divide-kiwi-border">
        {chapters.map((ch, i) => (
          <li key={ch.id} className="grid gap-2 px-3 py-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-6 text-kiwi-muted text-xs">{ch.chapterNumber ?? '—'}</span>
              <Rename
                label={t('syllabus.renameChapter', { name: ch.name })}
                value={ch.name}
                busy={rename.isPending}
                onSave={(name) => rename.mutate({ id: ch.id, name })}
              />
              <span className="text-kiwi-muted text-xs">
                {t('syllabus.counts', { live: ch.questionCount, retired: ch.retiredCount })}
              </span>
              <span className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  className={SMALL}
                  aria-label={t('syllabus.up', { name: ch.name })}
                  disabled={i === 0 || reorder.isPending}
                  onClick={() => reorder.mutate(moved(ids, i, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={SMALL}
                  aria-label={t('syllabus.down', { name: ch.name })}
                  disabled={i === chapters.length - 1 || reorder.isPending}
                  onClick={() => reorder.mutate(moved(ids, i, 1))}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={LIGHT_BUTTON}
                  aria-expanded={open === ch.id}
                  onClick={() => setOpen(open === ch.id ? null : ch.id)}
                >
                  {t('syllabus.topics', { count: ch.topics.length })}
                </button>
                <button
                  type="button"
                  className={LIGHT_BUTTON}
                  aria-expanded={concepts === ch.id}
                  onClick={() => setConcepts(concepts === ch.id ? null : ch.id)}
                >
                  {t('syllabus.concepts', { count: ch.conceptCount })}
                </button>
              </span>
            </div>
            {open === ch.id && <ChapterTopics chapter={ch} />}
            {concepts === ch.id && <ChapterConcepts chapter={ch} />}
          </li>
        ))}
      </ol>
      {(reorder.error || rename.error) && (
        <p role="alert" className="px-3 pb-2 text-rose-600 text-sm">
          {failureText(reorder.error ?? rename.error)}
        </p>
      )}
    </Panel>
  );
}
