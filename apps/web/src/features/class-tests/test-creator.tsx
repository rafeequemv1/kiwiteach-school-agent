import { ApiCallError, DIFFICULTIES } from '@kiwiteach/shared';
import { X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { type Chapter, ChapterPicker, SELECT } from '../question-bank/chapter-picker';
import { useBankChapters } from '../question-bank/use-bank';
import { useCreateTest } from './use-class-tests';

type Difficulty = (typeof DIFFICULTIES)[number];
interface Pick {
  chapter: Chapter;
  count: number;
  difficulty: Difficulty | '';
}

const BOX = 'h-9 rounded-lg border border-kiwi-border bg-kiwi-surface px-2 text-sm';

/** Build a test: pick chapters, how many questions from each, and optionally a difficulty. */
export function TestCreator({
  schoolId,
  onDone,
}: {
  schoolId: string;
  onDone: (testId: string) => void;
}) {
  const bank = useBankChapters(schoolId);
  const create = useCreateTest(schoolId);
  const [name, setName] = useState('');
  const [picks, setPicks] = useState<Pick[]>([]);
  const [shortfalls, setShortfalls] = useState<string[]>([]);

  if (bank.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (bank.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('bank.loadFailed')}
          <Button onClick={() => bank.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  if (bank.data.collections.length === 0) {
    return <CenteredMessage>{t('bank.noCollections')}</CenteredMessage>;
  }

  const total = picks.reduce((sum, p) => sum + p.count, 0);
  const add = (chapter: Chapter) =>
    setPicks((prev) =>
      prev.some((p) => p.chapter.id === chapter.id) || prev.length >= 40
        ? prev
        : [...prev, { chapter, count: Math.min(5, chapter.questionCount || 1), difficulty: '' }],
    );
  const update = (id: string, patch: Partial<Pick>) =>
    setPicks((prev) => prev.map((p) => (p.chapter.id === id ? { ...p, ...patch } : p)));

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(
      {
        name: name.trim() || t('tests.untitled'),
        chapters: picks.map((p) => ({
          chapterId: p.chapter.id,
          count: p.count,
          ...(p.difficulty && { difficulty: p.difficulty }),
        })),
      },
      {
        onSuccess: (data) => {
          const short = data.shortfalls.map((s) =>
            t('tests.shortfall', { chapter: s.chapterName, found: s.found, wanted: s.wanted }),
          );
          setShortfalls(short);
          if (short.length === 0) onDone(data.test.id);
          else setTimeout(() => onDone(data.test.id), 2500);
        },
      },
    );
  }

  const failure =
    create.error instanceof ApiCallError
      ? (errorMessage(create.error.code) ?? t('error.generic'))
      : create.error
        ? t('error.generic')
        : null;

  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] md:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="border-kiwi-border border-b p-4 md:sticky md:top-0 md:max-h-dvh md:overflow-y-auto md:border-r md:border-b-0">
        <p className="mb-3 text-kiwi-muted text-xs">{t('tests.pickChapters')}</p>
        <ChapterPicker bank={bank.data} chapterId={null} onPick={add} />
      </aside>
      <form
        onSubmit={submit}
        className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6"
      >
        <h1 className="font-semibold text-xl tracking-tight">{t('tests.new')}</h1>
        <label className="grid max-w-md gap-1 text-kiwi-muted text-xs">
          {t('tests.name')}
          <input
            value={name}
            maxLength={200}
            placeholder={t('tests.namePlaceholder')}
            onChange={(e) => setName(e.target.value)}
            className={`${BOX} text-kiwi-text`}
          />
        </label>
        {picks.length === 0 ? (
          <p className="rounded-xl border border-kiwi-border border-dashed p-6 text-center text-kiwi-muted text-sm">
            {t('tests.noChapters')}
          </p>
        ) : (
          <ul aria-label={t('tests.chosen')} className="grid gap-2">
            {picks.map((p) => (
              <li
                key={p.chapter.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-kiwi-border bg-kiwi-surface px-3 py-2"
              >
                <span className="min-w-0 flex-1 text-sm">
                  {p.chapter.name}
                  <span className="block text-kiwi-muted text-xs">
                    {t('tests.inBank', { count: p.chapter.questionCount })}
                  </span>
                </span>
                <label className="flex items-center gap-1 text-kiwi-muted text-xs">
                  {t('tests.questions')}
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={p.count}
                    onChange={(e) =>
                      update(p.chapter.id, {
                        count: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                      })
                    }
                    className={`${BOX} w-16 text-kiwi-text`}
                  />
                </label>
                <select
                  aria-label={t('bank.difficulty')}
                  value={p.difficulty}
                  onChange={(e) =>
                    update(p.chapter.id, { difficulty: e.target.value as Difficulty })
                  }
                  className={`${SELECT} w-auto`}
                >
                  <option value="">{t('tests.anyDifficulty')}</option>
                  {DIFFICULTIES.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                <QuietButton
                  type="button"
                  aria-label={t('tests.removeChapter', { chapter: p.chapter.name })}
                  onClick={() =>
                    setPicks((prev) => prev.filter((x) => x.chapter.id !== p.chapter.id))
                  }
                >
                  <X aria-hidden="true" className="size-4" />
                </QuietButton>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={picks.length === 0 || create.isPending}>
            {create.isPending ? t('tests.creating') : t('tests.create', { count: total })}
          </Button>
          {failure && (
            <p role="alert" className="text-rose-600 text-sm">
              {failure}
            </p>
          )}
        </div>
        {shortfalls.length > 0 && (
          <div role="status" className="grid gap-1 rounded-xl bg-amber-500/10 p-3 text-sm">
            {shortfalls.map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
