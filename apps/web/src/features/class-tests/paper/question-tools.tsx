import type { FigureSize, PrintQuestion } from '@kiwiteach/shared';
import { ArrowDown, ArrowUp, ChevronDown, Flag, RefreshCw, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { t } from '../../../i18n';
import { FlagForm } from '../../question-bank/flag-question';
import type { ReplaceOptions } from '../use-class-tests';
import { Popover } from './popover';
import { ReplacePanel } from './replace-panel';

export interface QuestionEdits {
  busy: boolean;
  /** The question being replaced now, its button turning. */
  replacing: string | null;
  flagged: ReadonlySet<string>;
  move: (id: string, by: -1 | 1) => void;
  replace: (id: string, options: ReplaceOptions) => void;
  remove: (id: string) => void;
  onFlagged: (id: string) => void;
  figureSize: (id: string) => FigureSize;
  setFigureSize: (id: string, size: FigureSize) => void;
}

const BUTTON =
  'inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-zinc-200 bg-white px-1 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40';
const SIZES: readonly FigureSize[] = ['small', 'medium', 'large'];

/**
 * One question of the paper on screen. Point at it, tap it or tab to it and its
 * tools show at the top right, as on the old paper: move, replace, figure
 * size, flag and delete. They are not part of the printed page.
 */
export function EditableQuestion({
  question: q,
  number,
  first,
  last,
  edits,
  zoom,
  found,
  children,
}: {
  question: PrintQuestion;
  number: number;
  first: boolean;
  last: boolean;
  edits: QuestionEdits;
  /** The page's shrink: the tools are drawn at full size on it. */
  zoom: number;
  /** The question the teacher searched for. */
  found: boolean;
  children: ReactNode;
}) {
  const [over, setOver] = useState(false);
  const [focused, setFocused] = useState(false);
  const [menu, setMenu] = useState(false);
  const shown = over || focused || menu || edits.replacing === q.id;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would change the paper's layout.
    <div
      role="group"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: focus shows the question's tools.
      tabIndex={0}
      aria-label={t('paperTools.question', { n: number })}
      data-paper-question={q.id}
      onPointerEnter={() => setOver(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOver(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        setFocused(false);
        setOver(false);
      }}
      className={`relative rounded-sm outline-none ${found ? 'ring-2 ring-amber-400 ring-offset-2' : shown ? 'ring-1 ring-zinc-300 ring-offset-2' : ''}`}
    >
      {children}
      {shown && (
        <div
          className="absolute top-0 right-0 z-20 print:hidden"
          style={{ zoom: 1 / Math.max(zoom, 0.1) }}
        >
          <Tools q={q} number={number} first={first} last={last} edits={edits} onMenu={setMenu} />
        </div>
      )}
    </div>
  );
}

function Tools({
  q,
  number: n,
  first,
  last,
  edits,
  onMenu,
}: {
  q: PrintQuestion;
  number: number;
  first: boolean;
  last: boolean;
  edits: QuestionEdits;
  onMenu: (open: boolean) => void;
}) {
  const { busy } = edits;
  const figure = Boolean(q.figureUrl) || Object.keys(q.stemImageUrls ?? {}).length > 0;
  const size = edits.figureSize(q.id);
  const resize = (by: -1 | 1) => {
    const next = SIZES[SIZES.indexOf(size) + by];
    if (next) edits.setFigureSize(q.id, next);
  };
  const flagged = edits.flagged.has(q.id);
  // The school's own questions have no others in the bank to swap with.
  const swappable = q.chapterId !== '';
  return (
    <div className="flex items-center gap-1 rounded-bl-lg border border-zinc-200 bg-white/95 p-1 shadow-md">
      <button
        type="button"
        className={BUTTON}
        disabled={busy || first}
        aria-label={t('paper.moveUp', { n })}
        title={t('paper.moveUp', { n })}
        onClick={() => edits.move(q.id, -1)}
      >
        <ArrowUp aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        className={BUTTON}
        disabled={busy || last}
        aria-label={t('paper.moveDown', { n })}
        title={t('paper.moveDown', { n })}
        onClick={() => edits.move(q.id, 1)}
      >
        <ArrowDown aria-hidden="true" className="size-4" />
      </button>
      {swappable && (
        <span className="flex">
          <button
            type="button"
            className={`${BUTTON} rounded-r-none`}
            disabled={busy}
            aria-label={t('paperTools.replace', { n })}
            title={t('replace.sameHint')}
            onClick={() => edits.replace(q.id, {})}
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${edits.replacing === q.id ? 'animate-spin' : ''}`}
            />
          </button>
          <Popover
            label={t('replace.more', { n })}
            trigger={<ChevronDown aria-hidden="true" className="size-3.5" />}
            className={`${BUTTON} -ml-px min-w-5! rounded-l-none px-0!`}
            disabled={busy}
            width={236}
            onOpenChange={onMenu}
          >
            {(close) => (
              <ReplacePanel
                difficulty={q.difficulty}
                kind={q.kind}
                hasTopic={Boolean(q.topicTag)}
                onReplace={(options) => {
                  close();
                  edits.replace(q.id, options);
                }}
              />
            )}
          </Popover>
        </span>
      )}
      {figure && (
        <span className="flex items-center rounded-md border border-zinc-200 bg-white text-zinc-600">
          <button
            type="button"
            className="h-6.5 w-5 font-bold hover:text-zinc-900 disabled:opacity-30"
            disabled={size === 'small'}
            aria-label={t('paperTools.figureSmaller')}
            title={t('paperTools.figureSmaller')}
            onClick={() => resize(-1)}
          >
            −
          </button>
          <span className="w-3 text-center font-semibold text-[10px]">
            {t(`paperTools.size.${size}`)}
          </span>
          <button
            type="button"
            className="h-6.5 w-5 font-bold hover:text-zinc-900 disabled:opacity-30"
            disabled={size === 'large'}
            aria-label={t('paperTools.figureLarger')}
            title={t('paperTools.figureLarger')}
            onClick={() => resize(1)}
          >
            +
          </button>
        </span>
      )}
      <Popover
        label={t(flagged ? 'flag.sent' : 'flag.title')}
        trigger={
          <Flag aria-hidden="true" className="size-4" fill={flagged ? 'currentColor' : 'none'} />
        }
        className={`${BUTTON} ${flagged ? 'text-rose-600!' : ''}`}
        width={256}
        onOpenChange={onMenu}
      >
        {(close) => (
          <FlagForm
            questionId={q.id}
            onSent={() => {
              close();
              edits.onFlagged(q.id);
            }}
          />
        )}
      </Popover>
      <button
        type="button"
        className={`${BUTTON} hover:text-rose-600!`}
        disabled={busy}
        aria-label={t('paperTools.delete', { n })}
        title={t('paperTools.delete', { n })}
        onClick={() => edits.remove(q.id)}
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
