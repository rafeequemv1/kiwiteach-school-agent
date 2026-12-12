import { DIFFICULTIES, type ResponseOf, type routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { BankMapView } from '../bank-map/bank-map-view';
import { MyReviews } from '../review/my-reviews';
import { QuestionReports } from '../review/question-reports';
import { ReviewApprovals } from '../review/review-approvals';
import { ReviewQueue } from '../review/review-queue';
import { ReviewerPay } from '../review/reviewer-pay';
import { type Chapter, ChapterPicker, SELECT } from './chapter-picker';
import { ChapterMaterials } from './materials/chapter-materials';
import { OwnQuestions } from './own/own-questions';
import { QuestionList } from './question-list';
import { ContentTools } from './tools/content-tools';
import { type BankFilters, useBankChapters } from './use-bank';

type Me = ResponseOf<typeof routes.me>;
const STAFF = new Set(['owner', 'admin', 'teacher']);
const KINDS = ['mcq', 'assertion', 'matching', 'statements'] as const;

type Mode = 'queue' | 'mine' | 'approvals' | 'reports' | 'pay' | 'content' | 'browse';

/**
 * The question bank. Teachers browse what their school can use; KiwiTeach's
 * question reviewers also get the review queue and their own reviews.
 */
export function QuestionBank({ me }: { me: Me }) {
  const reviewer = me.platformRoles.length > 0;
  const canBrowse = me.schools.some((s) => STAFF.has(s.role));
  const [mode, setMode] = useState<Mode>(reviewer ? 'queue' : 'browse');
  if (!reviewer) return <Browse me={me} />;
  const operator = me.platformRoles.includes('operator');
  const modes: Mode[] = [
    'queue',
    'mine',
    ...(operator ? (['approvals', 'reports', 'pay', 'content'] as const) : []),
    ...(canBrowse ? (['browse'] as const) : []),
  ];
  return (
    <div className="grid min-h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr]">
      <div
        role="tablist"
        aria-label={t('review.modes')}
        className="flex gap-1 overflow-x-auto border-kiwi-border border-b px-4 py-2"
      >
        {modes.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm ${
              mode === m ? 'bg-kiwi-hover font-medium' : 'text-kiwi-text-2 hover:bg-kiwi-hover'
            }`}
          >
            {t(`review.tab.${m}`)}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="grid min-h-0 grid-cols-[minmax(0,1fr)] content-start">
        {mode === 'queue' && <ReviewQueue />}
        {mode === 'mine' && <MyReviews />}
        {mode === 'approvals' && <ReviewApprovals />}
        {mode === 'reports' && <QuestionReports />}
        {mode === 'pay' && <ReviewerPay />}
        {mode === 'content' && <ContentTools />}
        {mode === 'browse' && <Browse me={me} />}
      </div>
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
  const [figure, setFigure] = useState(false);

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
    ? { chapterId: chapter.id, difficulty, kind, figure: figure ? 'true' : undefined }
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
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={figure}
                    onChange={(e) => setFigure(e.target.checked)}
                  />
                  {t('bank.figuresOnly')}
                </label>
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
