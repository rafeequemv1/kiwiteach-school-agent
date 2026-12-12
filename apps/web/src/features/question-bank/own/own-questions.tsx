import { DIFFICULTIES, type OwnQuestion } from '@kiwiteach/shared';
import { Plus } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { t } from '../../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../../ui';
import { SELECT } from '../chapter-picker';
import { QuestionCard } from '../question-card';
import { AddToTestDialog } from './add-to-test';
import { OwnQuestionActions } from './own-question-actions';
import { OwnQuestionForm } from './own-question-form';
import { type OwnFilters, useOwnQuestions } from './use-own-questions';

const PAGE = 20;
type Difficulty = (typeof DIFFICULTIES)[number];

/** An own question in the bank card's shape (multiple choice, no figures). */
export const asCard = (q: OwnQuestion) => ({
  id: q.id,
  chapterId: '',
  kind: 'mcq' as const,
  difficulty: q.difficulty,
  questionText: q.questionText,
  options: q.options,
  correctIndex: q.correctIndex,
  explanation: q.explanation,
  topicTag: q.topicTag,
  figureUrl: null,
  stemImageUrls: {},
  optionImageUrls: {},
  figureLayout: 'auto',
  columnA: null,
  columnB: null,
});

/**
 * The school's own questions (migration 0074): written here or saved from
 * an AI chat draft. Search and filter them, write and edit them, delete them
 * (with a warning when class tests use them) and add them to a class test.
 */
export function OwnQuestions({ schoolId }: { schoolId: string }) {
  const [search, setSearch] = useState('');
  const words = useDeferredValue(search.trim());
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState<OwnQuestion | 'new' | null>(null);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [adding, setAdding] = useState<string[] | null>(null);
  const filters: OwnFilters = {
    ...(words.length >= 2 && { q: words }),
    ...(subject && { subject }),
    ...(chapter && { chapter }),
    ...(difficulty && { difficulty }),
    limit: PAGE,
    offset,
  };
  const list = useOwnQuestions(schoolId, filters);
  const data = list.data;
  const chapters = (data?.chapters ?? []).filter((c) => !subject || c.subjectName === subject);
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setOffset(0);
    };
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-semibold text-xl tracking-tight">{t('own.title')}</h1>
        {picked.size > 0 && (
          <QuietButton className="border border-kiwi-border" onClick={() => setAdding([...picked])}>
            {t('own.addPicked', { count: picked.size })}
          </QuietButton>
        )}
        <Button className="inline-flex items-center gap-1.5" onClick={() => setEditing('new')}>
          <Plus aria-hidden="true" className="size-4" />
          {t('own.new')}
        </Button>
      </div>
      <p className="text-kiwi-muted text-sm">{t('own.about')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          placeholder={t('own.search')}
          aria-label={t('own.search')}
          onChange={(e) => reset(setSearch)(e.target.value)}
          className={`${SELECT} w-56`}
        />
        <select
          aria-label={t('own.subject')}
          className={`${SELECT} w-auto`}
          value={subject}
          onChange={(e) => {
            reset(setSubject)(e.target.value);
            setChapter('');
          }}
        >
          <option value="">
            {t('own.subject')}: {t('bank.all')}
          </option>
          {(data?.subjects ?? []).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label={t('own.chapter')}
          className={`${SELECT} w-auto max-w-56`}
          value={chapter}
          onChange={(e) => reset(setChapter)(e.target.value)}
        >
          <option value="">
            {t('own.chapter')}: {t('bank.all')}
          </option>
          {chapters.map((c) => (
            <option key={`${c.subjectName}:${c.name}`} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label={t('bank.difficulty')}
          className={`${SELECT} w-auto`}
          value={difficulty}
          onChange={(e) => reset(setDifficulty)(e.target.value as Difficulty | '')}
        >
          <option value="">
            {t('bank.difficulty')}: {t('bank.all')}
          </option>
          {DIFFICULTIES.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </div>
      {editing && (
        <OwnQuestionForm
          key={editing === 'new' ? 'new' : editing.id}
          schoolId={schoolId}
          question={editing === 'new' ? null : editing}
          subjects={data?.subjects ?? []}
          onDone={() => setEditing(null)}
        />
      )}
      {list.isPending ? (
        <CenteredMessage>{t('common.loading')}</CenteredMessage>
      ) : list.isError ? (
        <CenteredMessage>
          <span className="grid justify-items-center gap-3">
            {t('own.loadFailed')}
            <Button onClick={() => list.refetch()}>{t('common.retry')}</Button>
          </span>
        </CenteredMessage>
      ) : data && data.questions.length === 0 ? (
        <p className="rounded-xl border border-kiwi-border border-dashed p-6 text-center text-kiwi-muted text-sm">
          {t('own.empty')}
        </p>
      ) : (
        <>
          <p className="text-kiwi-muted text-xs">{t('own.count', { count: data?.total ?? 0 })}</p>
          <ol className="grid gap-3">
            {data?.questions.map((q, i) => (
              <li key={q.id}>
                <QuestionCard
                  question={asCard(q)}
                  number={offset + i + 1}
                  footer={
                    <OwnQuestionActions
                      schoolId={schoolId}
                      question={q}
                      picked={picked.has(q.id)}
                      onPick={() => toggle(q.id)}
                      onEdit={() => setEditing(q)}
                      onAdd={() => setAdding([q.id])}
                    />
                  }
                />
              </li>
            ))}
          </ol>
          <div className="flex items-center justify-between gap-2">
            <QuietButton
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - PAGE))}
            >
              {t('own.prev')}
            </QuietButton>
            <QuietButton
              disabled={offset + PAGE >= (data?.total ?? 0)}
              onClick={() => setOffset(offset + PAGE)}
            >
              {t('own.next')}
            </QuietButton>
          </div>
        </>
      )}
      {adding && (
        <AddToTestDialog
          schoolId={schoolId}
          questionIds={adding}
          onClose={() => {
            setAdding(null);
            setPicked(new Set());
          }}
        />
      )}
    </section>
  );
}
