import { ArrowDown, ArrowUp, Eye, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../../i18n';
import { downloadPptx } from './deck-export';
import { type Slide, serializeSlides } from './parse';
import { DownloadButton, PrintButton, TOOL_BUTTON, usePrint } from './print';
import { PrintedDeck, SlideDeck } from './slide-deck';
import { SlideFigureRow } from './slide-figure-row';
import { FigurePicker } from './slide-figures';
import { dressDeck, type SlideLayout } from './slide-layout';

/**
 * The slide deck editor for a saved deck: edit each slide's title, bullets
 * and notes, reorder, add and delete slides, then save it back, download it
 * as PowerPoint or print it ("Save as PDF").
 */

const MAX_SLIDES = 30;
const MAX_BULLETS = 8;

interface Draft {
  key: number;
  title: string;
  bullets: string;
  notes: string;
  image?: string | undefined;
  caption?: string | undefined;
  layout?: SlideLayout | undefined;
}

/** Layouts a teacher can pick for a teaching slide ('' lets the deck choose). */
const PICKABLE = ['', 'body', 'flow', 'table', 'mindmap'] as const;

let nextKey = 1;
const toDraft = (s: Slide): Draft => ({
  key: nextKey++,
  title: s.title,
  bullets: s.bullets.join('\n'),
  notes: s.notes,
  image: s.image,
  caption: s.caption,
  layout: s.layout,
});
const toSlide = (d: Draft): Slide => ({
  title: d.title.trim(),
  bullets: d.bullets
    .split('\n')
    .map((b) => b.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, MAX_BULLETS),
  notes: d.notes.trim(),
  ...(d.image && { image: d.image }),
  ...(d.image && d.caption && { caption: d.caption }),
  ...(d.layout && { layout: d.layout }),
});

const INPUT =
  'w-full rounded-lg border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 text-[13px] text-kiwi-text focus:border-kiwi-border-strong focus:outline-none';
const ICON =
  'inline-flex size-7 items-center justify-center rounded-md border border-kiwi-border text-kiwi-text-2 hover:bg-kiwi-hover disabled:opacity-40';

export function DeckEditor({
  title: initialTitle,
  slides: initial,
  onSave,
  schoolId,
}: {
  title: string;
  slides: Slide[];
  /** With a school, slides can take pictures from its chapters. */
  schoolId?: string;
  /** Saves the deck back; resolves when it is saved. */
  onSave: (title: string, source: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    (initial.length ? initial : [{ title: '', bullets: [], notes: '' }]).map(toDraft),
  );
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [preview, setPreview] = useState(false);
  const [picking, setPicking] = useState<number | null>(null);
  const printer = usePrint();
  const slides = drafts.map(toSlide);

  const change = (next: Draft[]) => {
    setDrafts(next);
    setDirty(true);
    setState('idle');
  };
  const edit = (key: number, patch: Partial<Draft>) =>
    change(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const move = (i: number, by: number) => {
    const next = [...drafts];
    const [one] = next.splice(i, 1);
    if (one) next.splice(i + by, 0, one);
    change(next);
  };
  const add = (at: number) =>
    change([
      ...drafts.slice(0, at),
      toDraft({ title: t('deck.newSlide'), bullets: [], notes: '' }),
      ...drafts.slice(at),
    ]);

  async function save() {
    setState('saving');
    try {
      await onSave(title.trim() || slides[0]?.title || t('made.slides'), serializeSlides(slides));
      setDirty(false);
      setState('saved');
    } catch {
      setState('failed');
    }
  }

  const printDeck = () => printer.print(<PrintedDeck deck={dressDeck(slides)} />);

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setDirty(true);
          }}
          aria-label={t('deck.title')}
          maxLength={200}
          className={`${INPUT} min-w-0 flex-1 font-semibold`}
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={!dirty || state === 'saving'}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 font-semibold text-[12px] text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
        >
          <Save aria-hidden="true" className="size-4" />
          {state === 'saving' ? t('deck.saving') : t('deck.save')}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setPreview(!preview)} className={TOOL_BUTTON}>
          {preview ? (
            <Pencil aria-hidden="true" className="size-4" />
          ) : (
            <Eye aria-hidden="true" className="size-4" />
          )}
          {preview ? t('deck.edit') : t('deck.preview')}
        </button>
        <DownloadButton label={t('made.pptx')} onClick={() => void downloadPptx(slides, title)} />
        <PrintButton label={t('deck.pdf')} onClick={printDeck} />
        <span role="status" className="text-[11px] text-kiwi-muted">
          {state === 'saved'
            ? t('deck.saved')
            : state === 'failed'
              ? t('deck.saveFailed')
              : dirty
                ? t('deck.unsaved')
                : ''}
        </span>
      </div>
      {preview ? (
        <SlideDeck source={serializeSlides(slides)} title={title} />
      ) : (
        <ol className="grid gap-2.5">
          {drafts.map((d, i) => (
            <li
              key={d.key}
              className="grid gap-1.5 rounded-xl border border-kiwi-border bg-kiwi-surface p-2.5"
            >
              <div className="flex items-center gap-1.5">
                <span className="w-6 shrink-0 text-center font-semibold text-[12px] text-kiwi-muted">
                  {i + 1}
                </span>
                <input
                  value={d.title}
                  onChange={(e) => edit(d.key, { title: e.target.value })}
                  aria-label={t('deck.slideTitle', { n: i + 1 })}
                  maxLength={200}
                  className={`${INPUT} font-medium`}
                />
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label={t('deck.up')}
                  className={ICON}
                >
                  <ArrowUp aria-hidden="true" className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === drafts.length - 1}
                  aria-label={t('deck.down')}
                  className={ICON}
                >
                  <ArrowDown aria-hidden="true" className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => change(drafts.filter((x) => x.key !== d.key))}
                  disabled={drafts.length === 1}
                  aria-label={t('deck.delete')}
                  className={ICON}
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                </button>
              </div>
              <textarea
                value={d.bullets}
                onChange={(e) => edit(d.key, { bullets: e.target.value })}
                aria-label={t('deck.bullets', { n: i + 1 })}
                placeholder={t('deck.bulletsHint')}
                rows={Math.min(8, Math.max(2, d.bullets.split('\n').length))}
                className={`${INPUT} resize-y`}
              />
              <input
                value={d.notes}
                onChange={(e) => edit(d.key, { notes: e.target.value })}
                aria-label={t('deck.notes', { n: i + 1 })}
                placeholder={t('deck.notesHint')}
                maxLength={500}
                className={`${INPUT} text-[12px]`}
              />
              <label className="flex items-center gap-2 text-[11px] text-kiwi-muted">
                {t('deck.layout')}
                <select
                  value={d.layout ?? ''}
                  onChange={(e) =>
                    edit(d.key, {
                      layout: (e.target.value || undefined) as SlideLayout | undefined,
                    })
                  }
                  className="rounded-md border border-kiwi-border bg-kiwi-surface px-1.5 py-0.5 text-[11px] text-kiwi-text"
                >
                  {PICKABLE.map((l) => (
                    <option key={l} value={l}>
                      {t(`deck.layout.${l || 'auto'}`)}
                    </option>
                  ))}
                </select>
              </label>
              {schoolId && (
                <SlideFigureRow
                  image={d.image}
                  n={i + 1}
                  onPick={() => setPicking(d.key)}
                  onRemove={() => edit(d.key, { image: undefined, caption: undefined })}
                />
              )}
              <button
                type="button"
                onClick={() => add(i + 1)}
                disabled={drafts.length >= MAX_SLIDES}
                className="inline-flex w-fit items-center gap-1 text-[11px] text-kiwi-muted hover:text-kiwi-text disabled:opacity-40"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                {t('deck.addAfter')}
              </button>
            </li>
          ))}
        </ol>
      )}
      {printer.portal}
      {schoolId && picking !== null && (
        <FigurePicker
          schoolId={schoolId}
          slide={drafts.findIndex((d) => d.key === picking) + 1}
          onPick={(f) => edit(picking, { image: f.url, caption: f.caption || undefined })}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}
