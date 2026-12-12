import type { QuestionDraft } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { MathText } from '../question-bank/math';
import { failureText } from '../review/errors';
import { AREA, BOX, ERROR } from './ui';
import { useDraftActions } from './use-knowledge';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** One AI draft: the question as students will see it, with the operator's actions. */
export function DraftCard({
  draft: d,
  selected,
  onSelect,
}: {
  draft: QuestionDraft;
  selected: boolean;
  onSelect: (on: boolean) => void;
}) {
  const actions = useDraftActions();
  const [editing, setEditing] = useState(false);
  const busy =
    actions.approve.isPending || actions.discard.isPending || actions.regenerate.isPending;
  const error = failureText(
    actions.approve.error ?? actions.discard.error ?? actions.regenerate.error,
  );
  return (
    <li className="grid gap-2 rounded-xl border border-kiwi-border p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <input
          type="checkbox"
          aria-label={t('drafts.select')}
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
        />
        <span className="rounded bg-kiwi-surface-muted px-1.5 py-0.5">{d.difficulty}</span>
        <span className="rounded bg-kiwi-surface-muted px-1.5 py-0.5">
          {t(`gen.type.${d.type}`)}
        </span>
        {d.chapterName && <span className="text-kiwi-muted">{d.chapterName}</span>}
        {d.topic && <span className="text-kiwi-muted">· {d.topic}</span>}
        {d.promptSetName && <span className="text-kiwi-muted">· {d.promptSetName}</span>}
      </div>
      {editing ? (
        <DraftEditor draft={d} onDone={() => setEditing(false)} />
      ) : (
        <>
          <MathText text={d.questionText} className="whitespace-pre-wrap text-sm" />
          <ol className="grid gap-1 text-sm">
            {d.options.map((o, i) => (
              <li
                key={`${i}-${o}`}
                className={i === d.correctIndex ? 'font-medium text-emerald-700' : ''}
              >
                ({LETTERS[i]}) <MathText text={o} />
              </li>
            ))}
          </ol>
          {d.correctIndex === null && <p className={ERROR}>{t('drafts.noAnswer')}</p>}
          {d.explanation && <MathText text={d.explanation} className="text-kiwi-muted text-xs" />}
        </>
      )}
      {!editing && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={DARK_BUTTON}
            disabled={busy}
            onClick={() => actions.approve.mutate(d.id)}
          >
            {t('drafts.approve')}
          </button>
          <button type="button" className={LIGHT_BUTTON} onClick={() => setEditing(true)}>
            {t('drafts.edit')}
          </button>
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={busy}
            onClick={() => actions.regenerate.mutate(d.id)}
          >
            {t(actions.regenerate.isPending ? 'drafts.regenerating' : 'drafts.regenerate')}
          </button>
          <button
            type="button"
            className={`${LIGHT_BUTTON} text-rose-600`}
            disabled={busy}
            onClick={() => actions.discard.mutate(d.id)}
          >
            {t('drafts.discard')}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </li>
  );
}

function DraftEditor({ draft: d, onDone }: { draft: QuestionDraft; onDone: () => void }) {
  const { edit } = useDraftActions();
  const [text, setText] = useState(d.questionText);
  const [options, setOptions] = useState(d.options);
  const [answer, setAnswer] = useState<number | null>(d.correctIndex);
  const [explanation, setExplanation] = useState(d.explanation ?? '');
  const ok = text.trim() && options.length >= 2 && options.every((o) => o.trim());
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        edit.mutate(
          {
            draftId: d.id,
            body: {
              questionText: text.trim(),
              options: options.map((o) => o.trim()),
              correctIndex: answer,
              explanation: explanation.trim(),
            },
          },
          { onSuccess: onDone },
        );
      }}
    >
      <textarea
        aria-label={t('drafts.question')}
        className={AREA}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {options.map((o, i) => (
        <label key={LETTERS[i]} className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name={`answer-${d.id}`}
            aria-label={t('drafts.correct', { letter: LETTERS[i] ?? '' })}
            checked={answer === i}
            onChange={() => setAnswer(i)}
          />
          ({LETTERS[i]})
          <input
            className={`${BOX} flex-1`}
            value={o}
            onChange={(e) => setOptions((old) => old.map((x, j) => (j === i ? e.target.value : x)))}
          />
        </label>
      ))}
      <textarea
        aria-label={t('drafts.explanation')}
        className={AREA}
        value={explanation}
        onChange={(e) => setExplanation(e.target.value)}
      />
      <div className="flex gap-2">
        <button type="submit" className={DARK_BUTTON} disabled={!ok || edit.isPending}>
          {t('drafts.save')}
        </button>
        <button type="button" className={LIGHT_BUTTON} onClick={onDone}>
          {t('common.cancel')}
        </button>
      </div>
      {edit.error && <p className={ERROR}>{failureText(edit.error)}</p>}
    </form>
  );
}
