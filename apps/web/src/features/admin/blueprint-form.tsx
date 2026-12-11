import { type Blueprint, type BlueprintBody, DIFFICULTIES, STYLE_KINDS } from '@kiwiteach/shared';
import { X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type * as z from 'zod';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { failureText } from '../review/errors';

type Row = z.infer<typeof Blueprint>;
type Body = z.input<typeof BlueprintBody>;
type Pct = Record<string, number>;

interface SubjectDraft {
  key: number;
  subject: string;
  count: number;
  className: string;
  /** "Chapter name: weight", one per line. */
  weights: string;
}

const INPUT =
  'h-9 min-w-0 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2 text-sm text-kiwi-text';
const LABEL = 'grid gap-1 text-kiwi-muted text-xs';
const num = (v: string, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));

function weightsText(s: Row['spec']['subjects'][number]) {
  return (s.chapters ?? []).map((c) => `${c.name}: ${c.weight}`).join('\n');
}

function parseWeights(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const at = line.lastIndexOf(':');
      const name = (at > 0 ? line.slice(0, at) : line).trim();
      const weight = at > 0 ? num(line.slice(at + 1), 10) : 1;
      return { name, weight };
    })
    .filter((c) => c.name.length > 0);
}

/** Create or edit one blueprint: subjects with counts and chapter weights, and the mixes. */
export function BlueprintForm({
  initial,
  busy,
  error,
  onSave,
  onCancel,
}: {
  initial: Row | null;
  busy: boolean;
  error: unknown;
  onSave: (body: Body) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [sortOrder, setSortOrder] = useState(initial?.sortOrder ?? 0);
  const [subjects, setSubjects] = useState<SubjectDraft[]>(
    (initial?.spec.subjects ?? [{ subject: '', count: 10 }]).map((s, key) => ({
      key,
      subject: s.subject,
      count: s.count,
      className: s.className ?? '',
      weights: 'chapters' in s ? weightsText(s) : '',
    })),
  );
  const [difficulty, setDifficulty] = useState<Pct>(initial?.spec.difficulty ?? {});
  const [styles, setStyles] = useState<Pct>(initial?.spec.styles ?? {});
  const [figures, setFigures] = useState(initial?.spec.figureCount ?? 0);
  const total = subjects.reduce((a, s) => a + s.count, 0);
  const patch = (key: number, p: Partial<SubjectDraft>) =>
    setSubjects((prev) => prev.map((s) => (s.key === key ? { ...s, ...p } : s)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const nonZero = (m: Pct) => Object.fromEntries(Object.entries(m).filter(([, v]) => v > 0));
    onSave({
      name: name.trim(),
      description: description.trim() || null,
      sortOrder,
      spec: {
        subjects: subjects
          .filter((s) => s.subject.trim())
          .map((s) => {
            const chapters = parseWeights(s.weights);
            return {
              subject: s.subject.trim(),
              count: Math.max(1, s.count),
              ...(s.className.trim() && { className: s.className.trim() }),
              ...(chapters.length > 0 && { chapters }),
            };
          }),
        ...(Object.keys(nonZero(difficulty)).length > 0 && { difficulty: nonZero(difficulty) }),
        ...(Object.keys(nonZero(styles)).length > 0 && { styles: nonZero(styles) }),
        ...(figures > 0 && { figureCount: figures }),
      },
    });
  };

  return (
    <form
      onSubmit={submit}
      className="grid min-w-0 gap-4 rounded-xl border border-kiwi-border bg-kiwi-surface p-4"
    >
      <h2 className="font-semibold">{initial ? t('blueprints.editTitle') : t('blueprints.new')}</h2>
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <label className={LABEL}>
          {t('blueprints.name')}
          <input
            value={name}
            maxLength={120}
            required
            onChange={(e) => setName(e.target.value)}
            className={INPUT}
          />
        </label>
        <label className={LABEL}>
          {t('blueprints.order')}
          <input
            type="number"
            min={0}
            max={1000}
            value={sortOrder}
            onChange={(e) => setSortOrder(num(e.target.value, 1000))}
            className={INPUT}
          />
        </label>
      </div>
      <label className={LABEL}>
        {t('blueprints.description')}
        <textarea
          value={description}
          maxLength={500}
          rows={2}
          onChange={(e) => setDescription(e.target.value)}
          className={`${INPUT} h-auto py-2`}
        />
      </label>
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium text-sm">
          {t('blueprints.subjects', { count: total })}
        </legend>
        {subjects.map((s) => (
          <div
            key={s.key}
            className="grid gap-2 rounded-lg border border-kiwi-border p-2 sm:grid-cols-[1fr_5rem_6rem_auto]"
          >
            <label className={LABEL}>
              {t('bank.subject')}
              <input
                value={s.subject}
                maxLength={80}
                onChange={(e) => patch(s.key, { subject: e.target.value })}
                className={INPUT}
              />
            </label>
            <label className={LABEL}>
              {t('tests.questions')}
              <input
                type="number"
                min={1}
                max={200}
                value={s.count}
                onChange={(e) => patch(s.key, { count: Math.max(1, num(e.target.value, 200)) })}
                className={INPUT}
              />
            </label>
            <label className={LABEL}>
              {t('blueprints.classFilter')}
              <input
                value={s.className}
                maxLength={40}
                onChange={(e) => patch(s.key, { className: e.target.value })}
                className={INPUT}
              />
            </label>
            <QuietButton
              type="button"
              className="self-end"
              aria-label={t('blueprints.removeSubject')}
              onClick={() => setSubjects((prev) => prev.filter((x) => x.key !== s.key))}
            >
              <X aria-hidden="true" className="size-4" />
            </QuietButton>
            <label className={`${LABEL} sm:col-span-4`}>
              {t('blueprints.weights')}
              <textarea
                value={s.weights}
                rows={2}
                placeholder={t('blueprints.weightsHint')}
                onChange={(e) => patch(s.key, { weights: e.target.value })}
                className={`${INPUT} h-auto py-2 font-mono text-xs`}
              />
            </label>
          </div>
        ))}
        <QuietButton
          type="button"
          className="justify-self-start border border-kiwi-border"
          disabled={subjects.length >= 12}
          onClick={() =>
            setSubjects((prev) => [
              ...prev,
              { key: Date.now(), subject: '', count: 10, className: '', weights: '' },
            ])
          }
        >
          {t('blueprints.addSubject')}
        </QuietButton>
      </fieldset>
      <div className="grid gap-2 text-xs">
        <p className="font-medium text-sm">{t('blueprints.mix')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-20 text-kiwi-muted">{t('bank.difficulty')}</span>
          {DIFFICULTIES.map((d) => (
            <label key={d} className="flex items-center gap-1">
              {d}
              <input
                type="number"
                min={0}
                max={100}
                value={difficulty[d] ?? 0}
                onChange={(e) => setDifficulty({ ...difficulty, [d]: num(e.target.value, 100) })}
                className={`${INPUT} w-16`}
              />
              %
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-20 text-kiwi-muted">{t('creator.style')}</span>
          {STYLE_KINDS.map((k) => (
            <label key={k} className="flex items-center gap-1">
              {t(`bank.kind.${k}`)}
              <input
                type="number"
                min={0}
                max={100}
                value={styles[k] ?? 0}
                onChange={(e) => setStyles({ ...styles, [k]: num(e.target.value, 100) })}
                className={`${INPUT} w-16`}
              />
              %
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2">
          <span className="w-20 text-kiwi-muted">{t('creator.figures')}</span>
          <input
            type="number"
            min={0}
            max={200}
            value={figures}
            onChange={(e) => setFigures(num(e.target.value, 200))}
            className={`${INPUT} w-16`}
          />
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(error)}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={busy || !name.trim() || subjects.every((s) => !s.subject.trim())}
        >
          {t('blueprints.save')}
        </Button>
        <QuietButton type="button" onClick={onCancel}>
          {t('common.cancel')}
        </QuietButton>
      </div>
    </form>
  );
}
