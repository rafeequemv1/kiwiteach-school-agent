import { X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../../i18n';
import { Button, Field } from '../../../ui';
import { TESTS_PATH } from '../../class-tests/paths';
import { useCreateTest } from '../../class-tests/use-class-tests';
import { failureText } from '../../review/errors';
import { usePath } from '../../shell/route';

/** Makes a class test from the chat's chapter, with questions from the school's question bank. */
export function PaperPanel({
  schoolId,
  chapter,
  onClose,
}: {
  schoolId: string;
  chapter: { id: string; name: string } | null;
  onClose: () => void;
}) {
  const [count, setCount] = useState('10');
  const create = useCreateTest(schoolId);
  const [, navigate] = usePath();
  const made = create.data?.test;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Math.round(Number(count));
    if (!chapter || !(n >= 1 && n <= 100)) return;
    create.mutate({
      name: t('made.paperName', { chapter: chapter.name }).slice(0, 200),
      chapters: [{ chapterId: chapter.id, count: n }],
    });
  };

  return (
    <section className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium text-sm">{t('made.paper')}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.cancel')}
          className="rounded-lg p-1 hover:bg-kiwi-hover"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
      {!chapter ? (
        <p className="text-kiwi-muted text-sm">{t('made.paperNeedsChapter')}</p>
      ) : made ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p role="status" className="min-w-0 flex-1">
            {t('made.paperMade', { name: made.name, count: made.questionCount })}
          </p>
          <Button onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${made.id}`)}>
            {t('made.paperOpen')}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <p className="w-full text-kiwi-muted text-sm">
            {t('made.paperHint', { chapter: chapter.name })}
          </p>
          <div className="w-40">
            <Field
              label={t('made.paperCount')}
              type="number"
              min={1}
              max={100}
              required
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={create.isPending}>
            {t('made.paperMake')}
          </Button>
        </form>
      )}
      {create.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(create.error)}
        </p>
      )}
    </section>
  );
}
