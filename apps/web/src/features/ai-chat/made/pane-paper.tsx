import type { PaperLayout } from '@kiwiteach/shared';
import { Hand, Redo2, Search, Undo2 } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { ManualPickModal } from '../../class-tests/creator/manual-pick';
import { EditableQuestion, type QuestionEdits } from '../../class-tests/paper/question-tools';
import { usePaperHistory } from '../../class-tests/paper/use-paper-history';
import { ViewMenu } from '../../class-tests/paper/view-menu';
import { buildSet } from '../../class-tests/print/paper-model';
import { QuestionPages } from '../../class-tests/print/paper-pages';
import {
  AnswerKeySheet,
  CoverSheet,
  type SheetContext,
} from '../../class-tests/print/paper-sheets';
import { PAPER_MM } from '../../class-tests/print/paper-style';
import { type PaperData, useSavePaperLayout } from '../../class-tests/print/use-paper';
import {
  useRemoveQuestion,
  useReplaceQuestion,
  useSetQuestions,
} from '../../class-tests/use-class-tests';
import { useBankChapters } from '../../question-bank/use-bank';
import { failureText } from '../../review/errors';
import { logoUrl } from '../../settings/use-settings-extras';
import { findQuestion } from './find-question';
import { TOOL_BUTTON } from './print';
import { useFitZoom } from './use-fit-zoom';
import '../../class-tests/print/paper.css';

const ICON_BUTTON = `${TOOL_BUTTON} disabled:opacity-40`;

/**
 * The paper's pages, shrunk to the pane's width, with the old preview's tools:
 * undo and redo, add by hand, find, the View menu, and on each question move,
 * replace, figure size, flag and delete.
 */
export function PanePaper({
  schoolId,
  testId,
  data,
  loading,
  onPrint,
}: {
  schoolId: string;
  testId: string;
  data: PaperData;
  /** The paper is being read again after an edit. */
  loading: boolean;
  onPrint: () => void;
}) {
  const [layout, setLayout] = useState<PaperLayout>(data.layout);
  const latest = useRef(layout);
  const save = useSavePaperLayout(schoolId, testId);
  const replace = useReplaceQuestion(schoolId, testId);
  const remove = useRemoveQuestion(schoolId, testId);
  const setQuestions = useSetQuestions(schoolId, testId);
  const history = usePaperHistory();
  const [flagged, setFlagged] = useState<ReadonlySet<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [find, setFind] = useState('');
  const [found, setFound] = useState<string | null>(null);
  const [missed, setMissed] = useState(false);
  const desk = useRef<HTMLElement>(null);
  const zoom = useFitZoom(desk, PAPER_MM[layout.paperSize].w);

  const set = buildSet(data.test.questions, undefined, layout);
  const ids = data.test.questions.map((q) => q.id);
  // As shown: gathered by subject when the paper has sections.
  const shown = set.questions.map((q) => q.id);
  const busy = replace.isPending || remove.isPending || setQuestions.isPending || loading;
  const error = replace.error ?? remove.error ?? setQuestions.error ?? save.error;

  const change = (patch: Partial<PaperLayout>) => {
    // Two quick changes build on each other, even before the first is drawn.
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setLayout(next);
    save.mutate(next);
  };
  /** One edit at a time; an old message goes away with the next one. */
  const fresh = () => {
    replace.reset();
    remove.reset();
    setQuestions.reset();
  };
  const reorder = (next: string[]) => {
    fresh();
    setQuestions.mutate(next, { onSuccess: () => history.record(ids) });
  };
  const step = (which: 'undo' | 'redo') => {
    const plan = which === 'undo' ? history.undo(ids) : history.redo(ids);
    if (!plan) return;
    fresh();
    setQuestions.mutate(plan.target, { onSuccess: plan.done });
  };
  const edits: QuestionEdits = {
    busy,
    replacing: replace.isPending ? replace.variables.questionId : null,
    flagged,
    move: (id, by) => {
      const at = shown.indexOf(id);
      const other = shown[at + by];
      if (!other) return;
      const next = [...shown];
      next[at] = other;
      next[at + by] = id;
      reorder(next);
    },
    replace: (questionId, options) => {
      fresh();
      replace.mutate({ questionId, options }, { onSuccess: () => history.record(ids) });
    },
    remove: (id) => {
      fresh();
      remove.mutate(id, { onSuccess: () => history.record(ids) });
    },
    onFlagged: (id) => setFlagged((old) => new Set(old).add(id)),
    figureSize: (id) => layout.figureSizes[id] ?? 'medium',
    setFigureSize: (id, size) =>
      change({ figureSizes: { ...latest.current.figureSizes, [id]: size } }),
  };
  const search = (e: FormEvent) => {
    e.preventDefault();
    const id = findQuestion(set.questions, find, found);
    setFound(id);
    setMissed(find.trim() !== '' && id === null);
    if (id) {
      desk.current
        ?.querySelector(`[data-paper-question="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ block: 'center' });
    }
  };
  const ctx: SheetContext = {
    layout,
    branding: data.branding,
    schoolName: data.schoolName,
    logo: data.logoVersion ? logoUrl(schoolId, data.logoVersion) : null,
    examName: layout.examName || data.test.name,
    set,
    meta: data.questionMeta,
  };

  return (
    <>
      <div className="sticky -top-3 z-30 flex sm:-top-4 flex-wrap items-center gap-1.5 bg-kiwi-bg py-1.5">
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={t('paper.undo')}
          title={t('paper.undo')}
          disabled={!history.canUndo || busy}
          onClick={() => step('undo')}
        >
          <Undo2 aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={t('paper.redo')}
          title={t('paper.redo')}
          disabled={!history.canRedo || busy}
          onClick={() => step('redo')}
        >
          <Redo2 aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          disabled={busy}
          onClick={() => setAdding(true)}
        >
          <Hand aria-hidden="true" className="size-4" />
          {t('paper.add')}
        </button>
        <form
          onSubmit={search}
          className="flex min-w-32 flex-1 items-center gap-1.5 rounded-lg border border-kiwi-border bg-kiwi-surface px-2"
        >
          <Search aria-hidden="true" className="size-3.5 shrink-0 text-kiwi-faint" />
          <input
            value={find}
            aria-label={t('paperTools.find')}
            placeholder={t('paperTools.find')}
            onChange={(e) => {
              setFind(e.target.value);
              setMissed(false);
              if (e.target.value === '') setFound(null);
            }}
            className="w-full min-w-0 bg-transparent py-1.5 text-[12px] outline-none"
          />
        </form>
        <ViewMenu layout={layout} onChange={change} onMore={onPrint} className={ICON_BUTTON} />
      </div>
      {missed && (
        <p role="status" className="text-kiwi-muted text-xs">
          {t('paperTools.notFound')}
        </p>
      )}
      {error && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(error)}
        </p>
      )}
      <section
        ref={desk}
        aria-label={t('agent.paperTest')}
        aria-busy={busy}
        className="paper-desk min-w-0 overflow-hidden rounded-xl p-3"
      >
        <div style={{ zoom }}>
          {layout.coverPage && <CoverSheet ctx={ctx} />}
          <QuestionPages
            ctx={ctx}
            wrap={(q, number, paper) => (
              <EditableQuestion
                key={q.id}
                question={q}
                number={number}
                first={number === 1}
                last={number === shown.length}
                edits={edits}
                zoom={zoom}
                found={found === q.id}
              >
                {paper}
              </EditableQuestion>
            )}
          />
          {layout.answerKey && shown.length > 0 && <AnswerKeySheet ctx={ctx} />}
        </div>
      </section>
      {adding && (
        <AddQuestions
          schoolId={schoolId}
          exclude={new Set(ids)}
          onPick={(picked) => reorder([...ids, ...picked])}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}

/** Picks questions by hand; the bank's chapters are read only once it opens. */
function AddQuestions({
  schoolId,
  exclude,
  onPick,
  onClose,
}: {
  schoolId: string;
  exclude: ReadonlySet<string>;
  onPick: (ids: string[]) => void;
  onClose: () => void;
}) {
  const bank = useBankChapters(schoolId);
  if (bank.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-xs">
        {failureText(bank.error)}
      </p>
    );
  }
  if (!bank.data) return <p role="status">{t('common.loading')}</p>;
  return (
    <ManualPickModal
      schoolId={schoolId}
      bank={bank.data}
      exclude={exclude}
      onPick={(qs) => onPick(qs.map((q) => q.id))}
      onClose={onClose}
    />
  );
}
