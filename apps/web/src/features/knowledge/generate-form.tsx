import { GEN_MAX_CHAPTERS, GEN_MAX_PER_DIFFICULTY, type SyllabusChapter } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { JobList } from './job-list';
import { PromptSetSelect } from './prompt-set-select';
import { BOX, ERROR, MUTED } from './ui';
import { useStartJob } from './use-knowledge';

const TYPES = ['mcq', 'assertion', 'statements', 'matching'] as const;
type Type = (typeof TYPES)[number];

/**
 * Generates draft questions from chapters' knowledge: one chapter (`fixed`),
 * or several at once as the batch forge. Progress shows below; drafts wait
 * for review in the drafts list.
 */
export function GenerateForm({
  kbId,
  chapters,
  fixed = false,
  onReview,
}: {
  kbId: string;
  chapters: SyllabusChapter[];
  fixed?: boolean;
  onReview?: (jobId: string) => void;
}) {
  const start = useStartJob();
  const [picked, setPicked] = useState<string[]>(fixed ? chapters.map((c) => c.id) : []);
  const [counts, setCounts] = useState({ easy: 2, medium: 2, hard: 1 });
  const [type, setType] = useState<Type>('mcq');
  const [topic, setTopic] = useState('');
  const [promptSetId, setPromptSetId] = useState<string | null>(null);
  const chosen = fixed ? chapters.map((c) => c.id) : picked;
  const total = counts.easy + counts.medium + counts.hard;

  function submit(e: FormEvent) {
    e.preventDefault();
    start.mutate({ kbId, chapterIds: chosen, ...counts, type, topic: topic.trim(), promptSetId });
  }

  const toggle = (id: string) =>
    setPicked((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));
  const count = (key: keyof typeof counts) => (
    <label className="grid gap-1 text-xs">
      {t(`gen.${key}`)}
      <input
        type="number"
        min={0}
        max={GEN_MAX_PER_DIFFICULTY}
        className={`${BOX} w-20`}
        value={counts[key]}
        onChange={(e) =>
          setCounts((old) => ({
            ...old,
            [key]: Math.max(0, Math.min(GEN_MAX_PER_DIFFICULTY, Number(e.target.value) || 0)),
          }))
        }
      />
    </label>
  );

  return (
    <div className="grid gap-4">
      <form onSubmit={submit} className="grid gap-3" aria-label={t('gen.title')}>
        {!fixed && (
          <fieldset className="grid gap-1.5">
            <legend className="mb-1 font-medium text-sm">
              {t('gen.chapters', { count: picked.length, max: GEN_MAX_CHAPTERS })}
            </legend>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                className="underline"
                onClick={() => setPicked(chapters.slice(0, GEN_MAX_CHAPTERS).map((c) => c.id))}
              >
                {t('gen.selectAll')}
              </button>
              <button type="button" className="underline" onClick={() => setPicked([])}>
                {t('gen.selectNone')}
              </button>
            </div>
            <div className="grid max-h-56 gap-1 overflow-y-auto rounded-lg border border-kiwi-border p-2 sm:grid-cols-2">
              {chapters.map((ch) => (
                <label key={ch.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={picked.includes(ch.id)}
                    disabled={!picked.includes(ch.id) && picked.length >= GEN_MAX_CHAPTERS}
                    onChange={() => toggle(ch.id)}
                  />
                  <span className="truncate">
                    {ch.name}
                    <span className="ml-1 text-kiwi-muted text-xs">{ch.subjectName}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="flex flex-wrap items-end gap-3">
          {count('easy')}
          {count('medium')}
          {count('hard')}
          <label className="grid gap-1 text-xs">
            {t('gen.type')}
            <select className={BOX} value={type} onChange={(e) => setType(e.target.value as Type)}>
              {TYPES.map((k) => (
                <option key={k} value={k}>
                  {t(`gen.type.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-1 text-xs">
            <span aria-hidden="true">{t('gen.promptSet')}</span>
            <PromptSetSelect kbId={kbId} value={promptSetId} onChange={setPromptSetId} />
          </div>
          <label className="grid min-w-40 flex-1 gap-1 text-xs">
            {t('gen.topic')}
            <input
              className={BOX}
              value={topic}
              maxLength={200}
              placeholder={t('gen.topicHint')}
              onChange={(e) => setTopic(e.target.value)}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className={DARK_BUTTON}
            disabled={total === 0 || chosen.length === 0 || start.isPending}
          >
            {t(fixed ? 'gen.start' : 'gen.startBatch')}
          </button>
          <span className={MUTED}>
            {t('gen.summary', { total: total * chosen.length, chapters: chosen.length })}
          </span>
        </div>
        {start.error && (
          <p role="alert" className={ERROR}>
            {failureText(start.error)}
          </p>
        )}
      </form>
      <JobList kbId={kbId} chapterIds={fixed ? chosen : undefined} onReview={onReview} />
    </div>
  );
}
