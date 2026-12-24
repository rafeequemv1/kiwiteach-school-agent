import {
  DIFFICULTIES,
  QUESTION_VISUALS,
  type QuestionVisual,
  type ResponseOf,
  type routes,
} from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { BankMapView } from '../bank-map/bank-map-view';
import { type Chapter, ChapterPicker, SELECT } from './chapter-picker';
import { ChapterMaterials } from './materials/chapter-materials';
import { OwnQuestions } from './own/own-questions';
import { QuestionList } from './question-list';
import { ContentTools } from './tools/content-tools';
import { type BankFilters, useBankChapters } from './use-bank';

type Me = ResponseOf<typeof routes.me>;
const STAFF = new Set(['owner', 'admin', 'teacher']);
const KINDS = ['mcq', 'assertion', 'matching', 'statements'] as const;

/**
 * The question bank. Teachers browse what their school can use; KiwiTeach's
 * operators also get the content tools.
 */
export function QuestionBank({ me }: { me: Me }) {
  const operator = me.platformRoles.includes('operator');
  const canBrowse = me.schools.some((s) => STAFF.has(s.role));
  const [tab, setTab] = useState<'browse' | 'content'>(canBrowse ? 'browse' : 'content');
  if (!operator) return <Browse me={me} />;
  if (!canBrowse) return <ContentTools />;
  return (
    <div className="grid min-h-full grid-cols-[minmax(0,1fr)] content-start">
      <nav
        aria-label={t('bank.views')}
        className="flex gap-1 border-kiwi-border border-b bg-kiwi-surface px-4 py-2"
      >
        {(['browse', 'content'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-current={tab === v ? 'page' : undefined}
            onClick={() => setTab(v)}
            className={`rounded-lg px-3 py-1.5 font-medium text-sm ${
              tab === v
                ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                : 'text-kiwi-text-2 hover:bg-kiwi-hover'
            }`}
          >
            {t(`bank.view.${v}`)}
          </button>
        ))}
      </nav>
      {tab === 'browse' ? <Browse me={me} /> : <ContentTools />}
    </div>
  );
}

function Browse({ me }: { me: Me }) {
  const schools = me.schools.filter((s) => STAFF.has(s.role));
  const [schoolId, setSchoolId] = useState(schools[0]?.id ?? null);
  const [view, setView] = useState<'bank' | 'own' | 'map'>('bank');
  const [opened, setOpened] = useState<string | null>(null);
  if (!schoolId) return <CenteredMessage>{t('bank.noSchool')}</CenteredMessage>;
  return (
    <div className="grid min-h-full grid-cols-[minmax(0,1fr)] content-start">
      <div className="flex flex-wrap items-center gap-3 border-kiwi-border border-b px-4 py-2">
        <div role="tablist" aria-label={t('own.views')} className="flex gap-1">
          {(['bank', 'own', 'map'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded-lg px-3 py-1.5 text-sm ${
                view === v ? 'bg-kiwi-hover font-medium' : 'text-kiwi-text-2 hover:bg-kiwi-hover'
              }`}
            >
              {t(`own.view.${v}`)}
            </button>
          ))}
        </div>
        {schools.length > 1 && (
          <label className="flex max-w-sm items-center gap-2 text-kiwi-muted text-xs">
            {t('bank.school')}
            <select
              className={`${SELECT} w-full`}
              value={schoolId}
              onChange={(e) => setSchoolId(e.target.value)}
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {view === 'bank' && (
        <SchoolBank key={`${schoolId}:${opened}`} schoolId={schoolId} initialChapterId={opened} />
      )}
      {view === 'own' && <OwnQuestions key={schoolId} schoolId={schoolId} />}
      {view === 'map' && (
        <div className="p-4 sm:p-6">
          <BankMapView
            key={schoolId}
            scope={{ schoolId }}
            onOpenChapter={(chapterId) => {
              setOpened(chapterId);
              setView('bank');
            }}
          />
        </div>
      )}
    </div>
  );
}

function SchoolBank({
  schoolId,
  initialChapterId,
}: {
  schoolId: string;
  initialChapterId: string | null;
}) {
  const bank = useBankChapters(schoolId);
  // The chapter is kept by id, so one opened from the bank map shows once the list loads.
  const [chapterId, setChapterId] = useState<string | null>(initialChapterId);
  const chapter: Chapter | null = bank.data?.chapters.find((c) => c.id === chapterId) ?? null;
  const setChapter = (c: Chapter | null) => setChapterId(c?.id ?? null);
  const [difficulty, setDifficulty] = useState<BankFilters['difficulty']>();
  const [kind, setKind] = useState<BankFilters['kind']>();
  const [visual, setVisual] = useState<QuestionVisual>();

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

  const filters: BankFilters | null = chapter
    ? { chapterId: chapter.id, difficulty, kind, visual }
    : null;

  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] md:grid-cols-[17rem_minmax(0,1fr)]">
      {/* On a phone the chapter list steps aside once a chapter is open. */}
      <aside
        className={`border-kiwi-border border-b p-4 md:sticky md:top-0 md:max-h-dvh md:overflow-y-auto md:border-r md:border-b-0 md:block ${chapter ? 'hidden' : ''}`}
      >
        <ChapterPicker bank={bank.data} chapterId={chapter?.id ?? null} onPick={setChapter} />
      </aside>
      <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6">
        {bank.data.chapters.every((c) => c.questionCount === 0) && (
          <p className="rounded-xl border border-kiwi-border bg-kiwi-surface-muted p-3 text-kiwi-muted text-sm">
            {t('bank.storeEmpty')}
          </p>
        )}
        {chapter ? (
          <>
            <div className="grid gap-3">
              <QuietButton
                className="justify-self-start md:hidden"
                onClick={() => setChapter(null)}
              >
                {t('bank.allChapters')}
              </QuietButton>
              <h1 className="font-semibold text-xl tracking-tight">{chapter.name}</h1>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={t('bank.difficulty')}
                  className={`${SELECT} w-auto`}
                  value={difficulty ?? ''}
                  onChange={(e) =>
                    setDifficulty((e.target.value || undefined) as typeof difficulty)
                  }
                >
                  <option value="">
                    {t('bank.difficulty')}: {t('bank.all')}
                  </option>
                  {DIFFICULTIES.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                <select
                  aria-label={t('bank.kind')}
                  className={`${SELECT} w-auto`}
                  value={kind ?? ''}
                  onChange={(e) => setKind((e.target.value || undefined) as typeof kind)}
                >
                  <option value="">
                    {t('bank.kind')}: {t('bank.all')}
                  </option>
                  {KINDS.map((k) => (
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
              </div>
            </div>
            <ChapterMaterials
              key={chapter.id}
              schoolId={schoolId}
              kbId={chapter.collectionId}
              chapterId={chapter.id}
            />
            <QuestionList schoolId={schoolId} filters={filters} />
          </>
        ) : (
          <p className="py-10 text-center text-kiwi-muted text-sm">{t('bank.pickChapter')}</p>
        )}
      </section>
    </div>
  );
}
