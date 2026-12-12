import {
  ApiCallError,
  FORGE_DIFFICULTIES,
  FORGE_KINDS,
  FORGE_MAX_CHAPTERS,
  FORGE_MAX_QUESTIONS,
  type ForgeDifficulty,
  type ForgeKind,
} from '@kiwiteach/shared';
import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errorMessage, t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { DraftBadge } from '../../ai-chat/made/pane-draft-forge';
import { QuestionCard } from '../../question-bank/question-card';
import { dollars } from '../../settings/use-settings';
import { BOX } from './chapter-row';
import { useForgeDraft, useForgeEstimate, useForgeStart } from './use-forge';

/** Chapters with fewer bank questions than this are pointed out. */
const FEW = 10;

export interface ForgeState {
  draftId: string;
  /** Questions ready to add; 0 while it is being written. */
  ready: number;
}

/**
 * "Generate with AI" for the chosen chapters: how many new questions, their
 * difficulty and styles, then a confirm step with the cost and what is left
 * of the school's allowance. The server writes them in the background; once
 * ready they are added to the test when it is made.
 */
export function AiGenerate({
  schoolId,
  chapters,
  value,
  onChange,
}: {
  schoolId: string;
  chapters: { id: string; name: string; questionCount: number }[];
  value: ForgeState | null;
  onChange: (next: ForgeState | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<ForgeDifficulty>('Mixed');
  const [kinds, setKinds] = useState<ForgeKind[]>(['mcq']);
  const [focus, setFocus] = useState('');
  const [preview, setPreview] = useState(false);
  const estimate = useForgeEstimate(schoolId);
  const start = useForgeStart(schoolId);
  const draft = useForgeDraft(schoolId, value?.draftId ?? null);
  const data = draft.data?.draft;
  const ready = data && data.status !== 'generating' ? data.questions.length : 0;

  useEffect(() => {
    if (value && value.ready !== ready) onChange({ ...value, ready });
  }, [value, ready, onChange]);

  const picked = chapters.slice(0, FORGE_MAX_CHAPTERS);
  const ask = {
    chapterIds: picked.map((c) => c.id),
    count,
    difficulty,
    kinds,
    ...(focus.trim() && { focus: focus.trim() }),
  };
  const few = chapters.filter((c) => c.questionCount < FEW);
  const failure = [estimate.error, start.error].find(Boolean);
  const failureText =
    failure instanceof ApiCallError
      ? (errorMessage(failure.code) ?? t('error.generic'))
      : failure
        ? t('error.generic')
        : null;

  if (value && data) {
    const written = data.questions.filter((q) => !q.bankQuestionId).length;
    return (
      <section aria-label={t('forge.title')} className={CARD}>
        <p className="flex items-center gap-2 font-semibold text-sm">
          <Sparkles aria-hidden="true" className="size-4 text-brand-500" />
          {t('forge.title')}
        </p>
        {data.status === 'generating' ? (
          <p role="status" className="text-kiwi-muted text-sm">
            {t('forge.writing', { count: written, target: data.target ?? count })}
            <br />
            <span className="text-xs">{t('forge.writingNote')}</span>
          </p>
        ) : data.questions.length > 0 ? (
          <p role="status" className="text-sm">
            {t('forge.ready', { count: data.questions.length })}
            {data.error && <span className="block text-amber-700 text-xs">{data.error}</span>}
          </p>
        ) : (
          <p role="alert" className="text-rose-600 text-sm">
            {data.error ?? t('forge.failed')}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {data.questions.length > 0 && (
            <QuietButton type="button" onClick={() => setPreview(!preview)}>
              {preview ? t('forge.hide') : t('forge.preview')}
            </QuietButton>
          )}
          <QuietButton type="button" onClick={() => onChange(null)}>
            {t('forge.discard')}
          </QuietButton>
        </div>
        {preview && (
          <ol className="grid gap-2">
            {data.questions.map((q, i) => (
              <li key={`${i}-${q.text.slice(0, 16)}`} className="grid gap-1">
                <DraftBadge question={q} />
                <QuestionCard
                  number={i + 1}
                  question={{
                    id: `forge-${i}`,
                    chapterId: '',
                    kind: 'mcq',
                    difficulty: q.difficulty,
                    questionText: q.text,
                    options: q.options,
                    correctIndex: q.correctIndex,
                    explanation: q.explanation,
                    topicTag: q.topic ?? null,
                    figureUrl: null,
                    stemImageUrls: {},
                    optionImageUrls: {},
                    figureLayout: 'auto',
                    columnA: null,
                    columnB: null,
                  }}
                />
              </li>
            ))}
          </ol>
        )}
      </section>
    );
  }

  if (!open) {
    return (
      <section aria-label={t('forge.title')} className={CARD}>
        {few.map((c) => (
          <p key={c.id} className="text-amber-700 text-xs dark:text-amber-400">
            {t('forge.fewInBank', { chapter: c.name, count: c.questionCount })}
          </p>
        ))}
        <QuietButton
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex w-fit items-center gap-1.5 border border-kiwi-border"
        >
          <Sparkles aria-hidden="true" className="size-4 text-brand-500" />
          {t('forge.open')}
        </QuietButton>
      </section>
    );
  }

  const est = estimate.data;
  const left = est?.allowance
    ? Math.max(
        0,
        est.allowance.limitMicros - est.allowance.spentMicros - est.allowance.reservedMicros,
      )
    : null;
  return (
    <section aria-label={t('forge.title')} className={CARD}>
      <p className="flex items-center gap-2 font-semibold text-sm">
        <Sparkles aria-hidden="true" className="size-4 text-brand-500" />
        {t('forge.title')}
      </p>
      <p className="text-kiwi-muted text-xs">{t('forge.intro')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('forge.count')}
          <input
            type="number"
            min={1}
            max={FORGE_MAX_QUESTIONS}
            value={count}
            onChange={(e) => {
              setCount(Math.max(1, Math.min(FORGE_MAX_QUESTIONS, Number(e.target.value) || 1)));
              estimate.reset();
            }}
            className={`${BOX} w-20 text-kiwi-text`}
          />
        </label>
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('forge.difficulty')}
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as ForgeDifficulty)}
            className={`${BOX} text-kiwi-text`}
          >
            {FORGE_DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {t(`forge.diff.${d}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 flex-1 basis-40 gap-1 text-kiwi-muted text-xs">
          {t('forge.focus')}
          <input
            value={focus}
            maxLength={200}
            placeholder={t('forge.focusHint')}
            onChange={(e) => setFocus(e.target.value)}
            className={`${BOX} text-kiwi-text`}
          />
        </label>
      </div>
      <fieldset className="flex flex-wrap gap-3 text-xs">
        <legend className="mb-1 text-kiwi-muted">{t('forge.kinds')}</legend>
        {FORGE_KINDS.map((k) => (
          <label key={k} className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={kinds.includes(k)}
              disabled={kinds.length === 1 && kinds.includes(k)}
              onChange={(e) =>
                setKinds(e.target.checked ? [...kinds, k] : kinds.filter((x) => x !== k))
              }
            />
            {t(`forge.kind.${k}`)}
          </label>
        ))}
      </fieldset>
      {est ? (
        <div role="dialog" aria-label={t('forge.confirmTitle', { count })} className={CONFIRM}>
          <p className="font-semibold text-sm">{t('forge.confirmTitle', { count })}</p>
          <p className="text-sm">{t('forge.cost', { cost: dollars(est.estimateMicros) })}</p>
          <p className="text-kiwi-muted text-xs">
            {est.allowance && left !== null
              ? t('forge.left', { left: dollars(left), limit: dollars(est.allowance.limitMicros) })
              : t('forge.noAllowance')}
          </p>
          {left !== null && left < est.estimateMicros && (
            <p className="text-amber-700 text-xs">{t('forge.tooMuch')}</p>
          )}
          {est.chapters
            .filter((c) => !c.hasText)
            .map((c) => (
              <p key={c.id} className="text-amber-700 text-xs">
                {t('forge.noText', { chapter: c.name })}
              </p>
            ))}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={start.isPending || !est.chapters.some((c) => c.hasText)}
              onClick={() =>
                start.mutate(ask, {
                  onSuccess: (res) => {
                    estimate.reset();
                    onChange({ draftId: res.draft.id, ready: 0 });
                  },
                })
              }
            >
              {start.isPending ? t('forge.starting') : t('forge.go')}
            </Button>
            <QuietButton type="button" onClick={() => estimate.reset()}>
              {t('common.cancel')}
            </QuietButton>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          className="w-fit"
          disabled={estimate.isPending || picked.length === 0}
          onClick={() => estimate.mutate(ask)}
        >
          {estimate.isPending ? t('forge.checking') : t('forge.check')}
        </Button>
      )}
      {failureText && (
        <p role="alert" className="text-rose-600 text-sm">
          {failureText}
        </p>
      )}
    </section>
  );
}

const CARD = 'grid gap-2 rounded-xl border border-kiwi-border border-dashed bg-kiwi-surface p-3';
const CONFIRM =
  'grid gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-500/10';
