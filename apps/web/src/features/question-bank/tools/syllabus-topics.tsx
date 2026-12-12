import { routes, type SyllabusChapter } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { LIGHT_BUTTON } from '../../../workspace';
import { ConfirmDelete } from '../../admin/admin-kit';
import { failureText } from '../../review/errors';
import { moved, SMALL } from './syllabus-util';
import { useSyllabusChange } from './use-content';

/** A name that turns into a text box to rename it. */
export function Rename({
  label,
  value,
  busy,
  onSave,
}: {
  label: string;
  value: string;
  busy: boolean;
  onSave: (name: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <button
        type="button"
        className="text-left hover:underline"
        title={label}
        onClick={() => setDraft(value)}
      >
        {value}
      </button>
    );
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const name = (draft ?? '').trim();
    if (name && name !== value) onSave(name);
    setDraft(null);
  }
  return (
    <form onSubmit={submit} className="flex items-center gap-1">
      <input
        aria-label={label}
        // biome-ignore lint/a11y/noAutofocus: the operator just asked to rename this.
        autoFocus
        className="h-7 rounded border border-kiwi-border bg-kiwi-surface px-2 text-sm"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button type="submit" className={SMALL} disabled={busy}>
        {t('review.save')}
      </button>
      <button type="button" className={SMALL} onClick={() => setDraft(null)}>
        {t('review.cancel')}
      </button>
    </form>
  );
}

/** A chapter's topics, in order: add, rename, reorder, remove. */
export function ChapterTopics({ chapter }: { chapter: SyllabusChapter }) {
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
  const add = useSyllabusChange((topic: string) =>
    api(routes.createTopic, { params: { chapterId: chapter.id }, body: { name: topic } }),
  );
  const rename = useSyllabusChange(({ id, name }: { id: string; name: string }) =>
    api(routes.renameTopic, { params: { topicId: id }, body: { name } }),
  );
  const remove = useSyllabusChange((id: string) =>
    api(routes.deleteTopic, { params: { topicId: id } }),
  );
  const reorder = useSyllabusChange((ids: string[]) =>
    api(routes.reorderTopics, { params: { chapterId: chapter.id }, body: { ids } }),
  );
  const ids = chapter.topics.map((tp) => tp.id);
  const error = add.error ?? rename.error ?? remove.error ?? reorder.error;

  return (
    <div className="ml-8 grid gap-2 rounded-md bg-kiwi-surface-muted p-2">
      <ol className="grid gap-1">
        {chapter.topics.map((topic, i) => (
          <li key={topic.id} className="flex flex-wrap items-center gap-2">
            <Rename
              label={t('syllabus.renameTopic', { name: topic.name })}
              value={topic.name}
              busy={rename.isPending}
              onSave={(next) => rename.mutate({ id: topic.id, name: next })}
            />
            <span className="ml-auto flex gap-1">
              <button
                type="button"
                className={SMALL}
                aria-label={t('syllabus.up', { name: topic.name })}
                disabled={i === 0 || reorder.isPending}
                onClick={() => reorder.mutate(moved(ids, i, -1))}
              >
                ↑
              </button>
              <button
                type="button"
                className={SMALL}
                aria-label={t('syllabus.down', { name: topic.name })}
                disabled={i === ids.length - 1 || reorder.isPending}
                onClick={() => reorder.mutate(moved(ids, i, 1))}
              >
                ↓
              </button>
              <button
                type="button"
                className={SMALL}
                disabled={remove.isPending}
                onClick={() => {
                  remove.reset();
                  setDeleting({ id: topic.id, name: topic.name });
                }}
              >
                {t('syllabus.removeTopic')}
              </button>
            </span>
          </li>
        ))}
      </ol>
      {deleting && (
        <ConfirmDelete
          name={deleting.name}
          kind={t('adminUi.kind.topic')}
          busy={remove.isPending}
          error={failureText(remove.error)}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        />
      )}
      {chapter.questionTopics.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="text-kiwi-muted">{t('syllabus.onQuestions')}</span>
          {chapter.questionTopics.map((tag) => (
            <button
              key={tag}
              type="button"
              className="rounded-full border border-kiwi-border px-2 py-0.5 hover:bg-kiwi-hover"
              disabled={add.isPending}
              onClick={() => add.mutate(tag)}
            >
              + {tag}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(name.trim(), { onSuccess: () => setName('') });
        }}
      >
        <input
          aria-label={t('syllabus.newTopic')}
          placeholder={t('syllabus.newTopic')}
          className="h-8 flex-1 rounded-md border border-kiwi-border bg-kiwi-surface px-2 text-sm"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className={LIGHT_BUTTON} disabled={!name.trim() || add.isPending}>
          {t('syllabus.addTopic')}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText(error)}
        </p>
      )}
    </div>
  );
}
