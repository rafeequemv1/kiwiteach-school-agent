import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { type PointerEvent, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { MathText } from '../../question-bank/math';
import { type Flashcard, parseFlashcards } from './parse-skills';
import { DownloadButton, fileName, PrintButton, saveFile, usePrint } from './print';

/**
 * The old School Agent's flash-card deck: one card at a time, tap (or Space)
 * to turn it over, swipe or arrow keys to move, and print or save the deck.
 */
export function FlashcardDeck({ source }: { source: string }) {
  const deck = parseFlashcards(source);
  const [at, setAt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const { print, portal } = usePrint();
  const total = deck.cards.length;
  if (total === 0) return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  const index = Math.min(at, total - 1);
  const card = deck.cards[index] as Flashcard;
  const title = deck.title || t('skills.flashcards');
  const go = (step: number) => {
    setFlipped(false);
    setAt(Math.max(0, Math.min(total - 1, index + step)));
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    start.current = e.clientX;
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (start.current !== null && e.buttons) setDrag(e.clientX - start.current);
  };
  const up = () => {
    if (start.current === null) return;
    start.current = null;
    if (drag > 72) go(-1);
    else if (drag < -72) go(1);
    else if (Math.abs(drag) < 12) setFlipped((f) => !f);
    setDrag(0);
  };
  const csv = () => {
    const cell = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const rows = [
      'front,back,hint',
      ...deck.cards.map((c) => [c.front, c.back, c.hint].map(cell).join(',')),
    ];
    saveFile(
      `${fileName(title, 'flashcards')}.csv`,
      'text/csv;charset=utf-8',
      `﻿${rows.join('\n')}`,
    );
  };

  return (
    <figure className="grid min-w-0 gap-3">
      <figcaption className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-semibold text-[14px]">
          <MathText text={title} />
        </span>
        <span className="text-[12px] text-kiwi-muted tabular-nums">
          {t('skills.cardOf', { n: index + 1, total })}
        </span>
      </figcaption>
      <div className="made-flip mx-auto w-full max-w-sm">
        <button
          type="button"
          aria-label={flipped ? t('skills.cardBack') : t('skills.cardFront')}
          aria-pressed={flipped}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => {
            start.current = null;
            setDrag(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') go(1);
            else if (e.key === 'ArrowLeft') go(-1);
            else if (e.key === ' ' || e.key === 'Enter') setFlipped((f) => !f);
            else return;
            e.preventDefault();
          }}
          style={{
            transform: `translateX(${drag}px) rotate(${Math.max(-12, Math.min(12, drag / 18))}deg)`,
          }}
          className="block aspect-[3/4] w-full touch-pan-y select-none text-left outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          <span
            className={`made-flip-inner relative block size-full ${flipped ? 'is-flipped' : ''}`}
          >
            <Face label={t('skills.prompt')} text={card.front} hint={card.hint} />
            <Face label={t('skills.answer')} text={card.back} back />
          </span>
        </button>
      </div>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => go(-1)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-kiwi-border bg-kiwi-surface px-2.5 text-[12px] font-medium text-kiwi-text-2 hover:bg-kiwi-hover disabled:opacity-40"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          {t('skills.prev')}
        </button>
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-3 text-[12px] font-medium text-white hover:bg-slate-800"
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
          {t('skills.flip')}
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => go(1)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-kiwi-border bg-kiwi-surface px-2.5 text-[12px] font-medium text-kiwi-text-2 hover:bg-kiwi-hover disabled:opacity-40"
        >
          {t('skills.next')}
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <PrintButton
          label={t('skills.printPdf')}
          onClick={() => print(<PrintedDeck title={title} cards={deck.cards} />)}
        />
        <DownloadButton label={t('skills.csv')} onClick={csv} />
      </div>
      {portal}
    </figure>
  );
}

function Face({
  label,
  text,
  hint,
  back,
}: {
  label: string;
  text: string;
  hint?: string;
  back?: boolean;
}) {
  return (
    <span
      className={`made-flip-face absolute inset-0 flex flex-col rounded-2xl border border-slate-300 bg-white px-6 py-7 text-slate-900 shadow-md ${back ? 'made-flip-back' : ''}`}
    >
      <span className="mb-3 font-semibold text-[10px] text-slate-400 uppercase tracking-[0.12em]">
        {label}
      </span>
      <span className="font-semibold text-[clamp(1rem,2.4vw,1.3rem)] leading-snug">
        <MathText text={text} />
      </span>
      {hint && (
        <span className="mt-4 text-[12px] text-slate-500">{t('skills.hint', { hint })}</span>
      )}
      <span className="mt-auto text-center text-[10px] text-slate-400">{t('skills.swipe')}</span>
    </span>
  );
}

/** The deck on paper: every card's front and back, as the old printable sheet. */
function PrintedDeck({ title, cards }: { title: string; cards: Flashcard[] }) {
  return (
    <article>
      <h1 className="mb-1 font-bold text-[16pt]">
        <MathText text={title} />
      </h1>
      <p className="mb-4 text-[9pt] text-zinc-600">
        {t('skills.cardCount', { count: cards.length })}
      </p>
      <ol className="grid gap-3">
        {cards.map((c, i) => (
          <li key={i} className="made-card rounded-lg border border-zinc-300 px-4 py-3">
            <p className="font-semibold text-[9pt] text-zinc-500">#{i + 1}</p>
            <p>
              <strong>{t('skills.prompt')}:</strong> <MathText text={c.front} />
            </p>
            <p>
              <strong>{t('skills.answer')}:</strong> <MathText text={c.back} />
            </p>
            {c.hint && <p className="text-zinc-600 italic">{t('skills.hint', { hint: c.hint })}</p>}
          </li>
        ))}
      </ol>
    </article>
  );
}
