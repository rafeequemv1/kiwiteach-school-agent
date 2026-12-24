import {
  type BankChaptersResponse,
  type BankQuestion,
  DIFFICULTIES,
  QUESTION_VISUALS,
  type QuestionVisual,
  STYLE_KINDS,
} from '@kiwiteach/shared';
import { X } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import type * as z from 'zod';
import { Dialog } from '../../../dialog';
import { t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { type Chapter, ChapterPicker, SELECT } from '../../question-bank/chapter-picker';
import { QuestionCard } from '../../question-bank/question-card';
import { type BankFilters, useBankQuestions } from '../../question-bank/use-bank';

type Bank = z.infer<typeof BankChaptersResponse>;
type Difficulty = (typeof DIFFICULTIES)[number];
type Style = (typeof STYLE_KINDS)[number];

/**
 * Pick questions by hand (the old ManualQuestionPickModal): browse a chapter,
 * filter by difficulty, style, figures or words, and tick questions. Questions
 * the school's tests already used are marked, as the old app did.
 */
export function ManualPickModal({
  schoolId,
  bank,
  exclude,
  batch,
  onPick,
  onClose,
}: {
  schoolId: string;
  bank: Bank;
  /** Questions already in the paper; shown as added. */
  exclude: ReadonlySet<string>;
  /** Only this batch's questions (the creator's repeater / regular filter). */
  batch?: 'repeater' | 'regular' | undefined;
  onPick: (questions: (BankQuestion & { chapterName: string })[]) => void;
  onClose: () => void;
}) {
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');
  const [kind, setKind] = useState<Style | ''>('');
  const [visual, setVisual] = useState<QuestionVisual>();
  const [unusedOnly, setUnusedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const words = useDeferredValue(search.trim());
  const [picked, setPicked] = useState<Map<string, BankQuestion & { chapterName: string }>>(
    () => new Map(),
  );
  const filters: BankFilters | null = chapter
    ? {
        chapterId: chapter.id,
        ...(difficulty && { difficulty }),
        ...(kind && { kind }),
        ...(visual && { visual }),
        ...(words.length >= 2 && { q: words }),
        ...(batch && { batch }),
      }
    : null;
  const list = useBankQuestions(schoolId, filters);
  const pages = list.data?.pages ?? [];
  const used = new Set(pages.flatMap((p) => p.used));
  const usedCounts = Object.assign({}, ...pages.map((p) => p.usedCounts)) as Record<string, number>;
  const questions = pages.flatMap((p) => p.questions).filter((q) => !unusedOnly || !used.has(q.id));

  const toggle = (q: BankQuestion) =>
    setPicked((prev) => {
      const next = new Map(prev);
      if (next.has(q.id)) next.delete(q.id);
      else next.set(q.id, { ...q, chapterName: chapter?.name ?? '' });
      return next;
    });

  return (
    <Dialog
      label={t('manual.title')}
      onClose={onClose}
      className="items-stretch justify-center p-2 sm:p-6"
    >
      <div className="flex h-full max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-kiwi-border bg-kiwi-surface text-kiwi-text shadow-raised">
        <div className="flex items-center gap-2 border-kiwi-border border-b px-4 py-3">
          <h2 className="flex-1 font-semibold text-[16px]">{t('manual.title')}</h2>
          <QuietButton aria-label={t('common.cancel')} onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
          </QuietButton>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] md:grid-cols-[16rem_minmax(0,1fr)]">
          <aside className="max-h-48 overflow-y-auto border-kiwi-border border-b p-3 md:max-h-none md:border-r md:border-b-0">
            <ChapterPicker bank={bank} chapterId={chapter?.id ?? null} onPick={setChapter} />
          </aside>
          <div className="flex min-h-0 flex-col">
            <div className="flex flex-wrap items-center gap-2 border-kiwi-border border-b p-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('manual.search')}
                aria-label={t('manual.search')}
                className={`${SELECT} w-48`}
              />
              <select
                aria-label={t('bank.difficulty')}
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty | '')}
                className={`${SELECT} w-auto`}
              >
                <option value="">{t('tests.anyDifficulty')}</option>
                {DIFFICULTIES.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <select
                aria-label={t('bank.kind')}
                value={kind}
                onChange={(e) => setKind(e.target.value as Style | '')}
                className={`${SELECT} w-auto`}
              >
                <option value="">{t('manual.anyStyle')}</option>
                {STYLE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(`bank.kind.${k}`)}
                  </option>
                ))}
              </select>
              <select
                aria-label={t('bank.visual')}
                className={`${SELECT} w-auto`}
                value={visual ?? ''}
                onChange={(e) => setVisual((e.target.value || undefined) as typeof visual)}
              >
                <option value="">
                  {t('bank.visual')}: {t('bank.all')}
                </option>
                {QUESTION_VISUALS.map((v) => (
                  <option key={v} value={v}>
                    {t(`bank.visual.${v}`)}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={unusedOnly}
                  onChange={(e) => setUnusedOnly(e.target.checked)}
                />
                {t('manual.unusedOnly')}
              </label>
              {pages[0] && (
                <span className="text-kiwi-muted text-xs">
                  {t('manual.found', { count: pages[0].total })}
                </span>
              )}
            </div>
            <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto p-3">
              {!chapter && (
                <p className="py-10 text-center text-kiwi-muted text-sm">
                  {t('manual.pickChapter')}
                </p>
              )}
              {list.isPending && chapter && (
                <p className="py-10 text-center text-kiwi-muted text-sm">{t('common.loading')}</p>
              )}
              {questions.map((q, i) => {
                const already = exclude.has(q.id);
                return (
                  <QuestionCard
                    flaggable
                    key={q.id}
                    question={q}
                    number={i + 1}
                    answers={false}
                    footer={
                      <div className="flex flex-wrap items-center gap-2 border-kiwi-border border-t pt-2">
                        <label className="flex items-center gap-2 font-medium text-sm">
                          <input
                            type="checkbox"
                            disabled={already}
                            checked={already || picked.has(q.id)}
                            onChange={() => toggle(q)}
                          />
                          {already ? t('manual.inPaper') : t('manual.pick')}
                        </label>
                        {used.has(q.id) && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                            {t('manual.used')} ·{' '}
                            {t('usage.usedTimes', { count: usedCounts[q.id] ?? 1 })}
                          </span>
                        )}
                      </div>
                    }
                  />
                );
              })}
              {list.hasNextPage && (
                <QuietButton
                  className="justify-self-center border border-kiwi-border"
                  disabled={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                >
                  {t('manual.more')}
                </QuietButton>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-kiwi-border border-t px-4 py-3">
          <span className="flex-1 text-kiwi-muted text-sm">
            {t('manual.picked', { count: picked.size })}
          </span>
          <QuietButton onClick={onClose}>{t('common.cancel')}</QuietButton>
          <Button
            disabled={picked.size === 0}
            onClick={() => {
              onPick([...picked.values()]);
              onClose();
            }}
          >
            {t('manual.add', { count: picked.size })}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
