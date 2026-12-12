import { ApiCallError, type BankQuestion } from '@kiwiteach/shared';
import { Hand, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { Button, CenteredMessage, QuietButton } from '../../ui';
import { type Chapter, ChapterPicker } from '../question-bank/chapter-picker';
import { useBankChapters } from '../question-bank/use-bank';
import { AiGenerate, type ForgeState } from './creator/ai-generate';
import { AvoidRecent } from './creator/avoid-recent';
import { type BatchFilter, BatchFilterControl } from './creator/batch-filter';
import { BlueprintStart } from './creator/blueprint-start';
import { BOX, ChapterRow, type ChapterRowState, mixTooBig } from './creator/chapter-row';
import { ManualPickModal } from './creator/manual-pick';
import { chapterPicks, type PaperMix } from './creator/mix';
import { MixPanel } from './creator/mix-panel';
import { attachForge } from './creator/use-forge';
import { pathOf } from './explorer/folder-dialog';
import { useCreateTest } from './use-class-tests';
import { useAllTestFolders } from './use-test-folders';

type Picked = BankQuestion & { chapterName: string };
const NO_MIX: PaperMix = { difficulty: null, styles: null, figures: null };

/**
 * Build a test, as the old TestCreatorView: start from a blueprint or pick
 * chapters, set counts, topics and the difficulty, style and figure mix, add
 * questions by hand, and file it in a folder with an optional date.
 */
export function TestCreator({
  schoolId,
  folderId: initialFolder,
  onDone,
}: {
  schoolId: string;
  folderId: string | null;
  onDone: (testId: string) => void;
}) {
  const bank = useBankChapters(schoolId);
  const create = useCreateTest(schoolId);
  const [folderQuery] = useAllTestFolders([schoolId]);
  const [name, setName] = useState('');
  const [rows, setRows] = useState<ChapterRowState[]>([]);
  const [mix, setMix] = useState<PaperMix>(NO_MIX);
  const [manual, setManual] = useState<Picked[]>([]);
  const [picking, setPicking] = useState(false);
  const [folderId, setFolderId] = useState(initialFolder ?? '');
  const [scheduledOn, setScheduledOn] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const [avoidDays, setAvoidDays] = useState<number | null>(null);
  const [batch, setBatch] = useState<BatchFilter>('all');
  // Questions the AI is writing (or wrote) from the chosen chapters, added once the test exists.
  const [forge, setForge] = useState<ForgeState | null>(null);
  const [forgeFailed, setForgeFailed] = useState(false);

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

  const folders = folderQuery?.data?.folders ?? [];
  const folderNodes = folders.map((f) => ({ ...f, schoolId }));
  const total = rows.reduce((sum, p) => sum + p.count, 0) + manual.length + (forge?.ready ?? 0);
  const add = (chapter: Chapter) =>
    setRows((prev) =>
      prev.some((p) => p.chapter.id === chapter.id) || prev.length >= 120
        ? prev
        : [
            ...prev,
            { chapter, count: Math.min(5, chapter.questionCount || 1), topics: [], mix: null },
          ],
    );
  const update = (id: string, patch: Partial<ChapterRowState>) =>
    setRows((prev) => prev.map((p) => (p.chapter.id === id ? { ...p, ...patch } : p)));
  const sumOver = (m: Record<string, number | undefined> | null) =>
    Object.values(m ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0) > 100;
  const invalid = rows.some(mixTooBig) || sumOver(mix.difficulty) || sumOver(mix.styles);

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(
      {
        name: name.trim() || t('tests.untitled'),
        chapters: chapterPicks(
          rows.map((r) => ({
            chapterId: r.chapter.id,
            count: r.count,
            topics: r.topics,
            mix: r.mix,
          })),
          mix,
        ),
        questionIds: manual.map((q) => q.id),
        ...(folderId && { folderId }),
        ...(scheduledOn && { scheduledOn }),
        ...(avoidDays !== null && { avoidUsedDays: avoidDays }),
        ...(batch !== 'all' && { studentBatch: batch }),
      },
      {
        onSuccess: async (data) => {
          const attached = forge?.ready
            ? await attachForge(schoolId, forge.draftId, { testId: data.test.id }).then(
                () => true,
                () => false,
              )
            : true;
          setForgeFailed(!attached);
          const short = data.shortfalls.map((s) =>
            t('tests.shortfall', { chapter: s.chapterName, found: s.found, wanted: s.wanted }),
          );
          setNotes(short);
          if (short.length === 0 && attached) onDone(data.test.id);
          else setTimeout(() => onDone(data.test.id), 2500);
        },
        // No bank question fits (a chapter the bank barely covers): the AI questions alone make the test.
        onError: (err) => {
          if (!(err instanceof ApiCallError) || err.code !== 'no_questions' || !forge?.ready)
            return;
          void attachForge(schoolId, forge.draftId, {
            name: name.trim() || t('tests.untitled'),
            ...(folderId && { folderId }),
            ...(scheduledOn && { scheduledOn }),
          }).then(
            (res) => onDone(res.testId),
            () => setForgeFailed(true),
          );
        },
      },
    );
  }

  const failure =
    create.error instanceof ApiCallError
      ? create.error.code === 'no_questions' && forge?.ready
        ? null
        : (errorMessage(create.error.code) ?? t('error.generic'))
      : create.error
        ? t('error.generic')
        : null;

  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] md:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="grid content-start gap-4 border-kiwi-border border-b p-4 md:sticky md:top-0 md:max-h-dvh md:overflow-y-auto md:border-r md:border-b-0">
        <BlueprintStart
          schoolId={schoolId}
          bank={bank.data}
          onApply={(plan) => {
            const byId = new Map(bank.data.chapters.map((c) => [c.id, c]));
            setRows(
              plan.picks.flatMap((p) => {
                const chapter = byId.get(p.chapterId);
                return chapter ? [{ chapter, count: p.count, topics: [], mix: null }] : [];
              }),
            );
            const spec = plan.blueprint.spec;
            setMix({
              difficulty: spec.difficulty ?? null,
              styles: spec.styles ?? null,
              figures: spec.figureCount ?? null,
            });
            if (!name.trim()) setName(plan.blueprint.name);
            setNotes(plan.missingSubjects.map((s) => t('blueprint.missing', { subject: s })));
          }}
        />
        <QuietButton
          type="button"
          className="inline-flex items-center justify-center gap-1.5 border border-kiwi-border"
          onClick={() => setPicking(true)}
        >
          <Hand aria-hidden="true" className="size-4" />
          {t('manual.open')}
        </QuietButton>
        <div>
          <p className="mb-3 text-kiwi-muted text-xs">{t('tests.pickChapters')}</p>
          <ChapterPicker bank={bank.data} chapterId={null} onPick={add} />
        </div>
      </aside>
      <form
        onSubmit={submit}
        className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 p-4 sm:p-6"
      >
        <h1 className="font-semibold text-xl tracking-tight">{t('tests.new')}</h1>
        <div className="flex flex-wrap gap-3">
          <label className="grid min-w-0 flex-1 basis-64 gap-1 text-kiwi-muted text-xs">
            {t('tests.name')}
            <input
              value={name}
              maxLength={200}
              placeholder={t('tests.namePlaceholder')}
              onChange={(e) => setName(e.target.value)}
              className={`${BOX} text-kiwi-text`}
            />
          </label>
          <label className="grid gap-1 text-kiwi-muted text-xs">
            {t('creator.folder')}
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className={`${BOX} text-kiwi-text`}
            >
              <option value="">{t('folders.unfiled')}</option>
              {folderNodes.map((f) => (
                <option key={f.id} value={f.id}>
                  {pathOf(f, folderNodes)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-kiwi-muted text-xs">
            {t('testDetails.date')}
            <input
              type="date"
              value={scheduledOn}
              onChange={(e) => setScheduledOn(e.target.value)}
              className={`${BOX} text-kiwi-text`}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <AvoidRecent days={avoidDays} onChange={setAvoidDays} />
          <BatchFilterControl value={batch} onChange={setBatch} />
        </div>
        {rows.length === 0 && manual.length === 0 ? (
          <p className="rounded-xl border border-kiwi-border border-dashed p-6 text-center text-kiwi-muted text-sm">
            {t('tests.noChapters')}
          </p>
        ) : (
          rows.length > 0 && (
            <ul aria-label={t('tests.chosen')} className="grid gap-2">
              {rows.map((r) => (
                <ChapterRow
                  key={r.chapter.id}
                  schoolId={schoolId}
                  row={r}
                  onChange={(patch) => update(r.chapter.id, patch)}
                  onRemove={() =>
                    setRows((prev) => prev.filter((x) => x.chapter.id !== r.chapter.id))
                  }
                />
              ))}
            </ul>
          )
        )}
        {manual.length > 0 && (
          <section aria-label={t('manual.chosen')} className="grid gap-1.5">
            <p className="font-semibold text-xs">
              {t('manual.chosenCount', { count: manual.length })}
            </p>
            <ul className="grid gap-1">
              {manual.map((q) => (
                <li
                  key={q.id}
                  className="flex items-center gap-2 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-1.5 text-xs"
                >
                  <span className="min-w-0 flex-1 truncate">{q.questionText}</span>
                  <span className="text-kiwi-muted">{q.chapterName}</span>
                  <QuietButton
                    type="button"
                    aria-label={t('manual.remove')}
                    onClick={() => setManual((prev) => prev.filter((x) => x.id !== q.id))}
                  >
                    <X aria-hidden="true" className="size-3.5" />
                  </QuietButton>
                </li>
              ))}
            </ul>
          </section>
        )}
        {rows.length > 0 && (
          <AiGenerate
            schoolId={schoolId}
            chapters={rows.map((r) => r.chapter)}
            value={forge}
            onChange={setForge}
          />
        )}
        {rows.length > 0 && <MixPanel mix={mix} onChange={setMix} total={total} />}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={total === 0 || invalid || create.isPending}>
            {create.isPending ? t('tests.creating') : t('tests.create', { count: total })}
          </Button>
          {(failure || forgeFailed) && (
            <p role="alert" className="text-rose-600 text-sm">
              {failure ?? t('forge.attachFailed')}
            </p>
          )}
        </div>
        {notes.length > 0 && (
          <div role="status" className="grid gap-1 rounded-xl bg-amber-500/10 p-3 text-sm">
            {notes.map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        )}
      </form>
      {picking && (
        <ManualPickModal
          schoolId={schoolId}
          bank={bank.data}
          exclude={new Set(manual.map((q) => q.id))}
          batch={batch === 'all' ? undefined : batch}
          onPick={(qs) => setManual((prev) => [...prev, ...qs])}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
