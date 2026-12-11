import { DIFFICULTIES, STYLE_KINDS } from '@kiwiteach/shared';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../../i18n';
import { QuietButton } from '../../../ui';
import type { Chapter } from '../../question-bank/chapter-picker';
import { useChapterTopics } from '../use-blueprints';
import type { ChapterMix, Mix } from './mix';

export interface ChapterRowState {
  chapter: Chapter;
  count: number;
  topics: string[];
  /** Own counts instead of the paper's mix. */
  mix: ChapterMix | null;
}

export const BOX = 'h-9 rounded-lg border border-kiwi-border bg-kiwi-surface px-2 text-sm';
const SMALL = `${BOX} w-14 text-kiwi-text`;
const TOGGLE = 'inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-kiwi-hover';

const clamp = (v: string, max: number) => Math.max(0, Math.min(max, Number(v) || 0));
const total = (mix: Mix<string>) => Object.values(mix).reduce<number>((a, b) => a + (b ?? 0), 0);

/** Whether a chapter's own mix asks for more than its count. */
export function mixTooBig(row: ChapterRowState): boolean {
  const m = row.mix;
  if (!m) return false;
  return (
    total(m.difficulty) > row.count || total(m.styles) > row.count || (m.figures ?? 0) > row.count
  );
}

/** One chosen chapter: how many questions, which topics, and optionally its own mix. */
export function ChapterRow({
  schoolId,
  row,
  onChange,
  onRemove,
}: {
  schoolId: string;
  row: ChapterRowState;
  onChange: (patch: Partial<ChapterRowState>) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState<'topics' | 'mix' | null>(null);
  const topics = useChapterTopics(schoolId, open === 'topics' ? row.chapter.id : null);
  const mix = row.mix;
  const setMix = (patch: Partial<ChapterMix>) =>
    onChange({ mix: { difficulty: {}, styles: {}, figures: null, ...mix, ...patch } });
  const toggle = (which: 'topics' | 'mix') => setOpen(open === which ? null : which);
  const Chevron = (which: 'topics' | 'mix') => (open === which ? ChevronUp : ChevronDown);
  const TopicIcon = Chevron('topics');
  const MixIcon = Chevron('mix');

  return (
    <li className="grid gap-2 rounded-xl border border-kiwi-border bg-kiwi-surface px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 text-sm">
          {row.chapter.name}
          <span className="block text-kiwi-muted text-xs">
            {[row.chapter.subjectName, row.chapter.className].filter(Boolean).join(' · ')}
            {' · '}
            {t('tests.inBank', { count: row.chapter.questionCount })}
          </span>
        </span>
        <label className="flex items-center gap-1 text-kiwi-muted text-xs">
          {t('tests.questions')}
          <input
            type="number"
            min={1}
            max={100}
            value={row.count}
            onChange={(e) => onChange({ count: Math.max(1, clamp(e.target.value, 100)) })}
            className={`${BOX} w-16 text-kiwi-text`}
          />
        </label>
        <button
          type="button"
          aria-expanded={open === 'topics'}
          onClick={() => toggle('topics')}
          className={TOGGLE}
        >
          {row.topics.length > 0
            ? t('creator.topicsSome', { count: row.topics.length })
            : t('creator.topicsAll')}
          <TopicIcon aria-hidden="true" className="size-3" />
        </button>
        <button
          type="button"
          aria-expanded={open === 'mix'}
          onClick={() => toggle('mix')}
          className={TOGGLE}
        >
          {mix ? t('creator.ownMix') : t('creator.paperMix')}
          <MixIcon aria-hidden="true" className="size-3" />
        </button>
        <QuietButton
          type="button"
          aria-label={t('tests.removeChapter', { chapter: row.chapter.name })}
          onClick={onRemove}
        >
          <X aria-hidden="true" className="size-4" />
        </QuietButton>
      </div>

      {open === 'topics' && (
        <fieldset className="grid gap-1 border-kiwi-border border-t pt-2">
          <legend className="sr-only">
            {t('creator.topicsFor', { chapter: row.chapter.name })}
          </legend>
          {topics.isPending && <p className="text-kiwi-muted text-xs">{t('common.loading')}</p>}
          {topics.data?.topics.length === 0 && (
            <p className="text-kiwi-muted text-xs">{t('creator.noTopics')}</p>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {topics.data?.topics.map((tp) => (
              <label key={tp.topic} className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={row.topics.includes(tp.topic)}
                  onChange={(e) =>
                    onChange({
                      topics: e.target.checked
                        ? [...row.topics, tp.topic]
                        : row.topics.filter((x) => x !== tp.topic),
                    })
                  }
                />
                {tp.topic}
                <span className="text-kiwi-faint">
                  {t('creator.topicCount', { count: tp.count, unused: tp.unused })}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {open === 'mix' && (
        <div className="grid gap-2 border-kiwi-border border-t pt-2 text-xs">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={mix !== null}
              onChange={(e) =>
                onChange({
                  mix: e.target.checked ? { difficulty: {}, styles: {}, figures: null } : null,
                })
              }
            />
            {t('creator.useOwnMix')}
          </label>
          {mix && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-20 text-kiwi-muted">{t('bank.difficulty')}</span>
                {DIFFICULTIES.map((d) => (
                  <label key={d} className="flex items-center gap-1">
                    {d}
                    <input
                      type="number"
                      min={0}
                      max={row.count}
                      value={mix.difficulty[d] ?? 0}
                      onChange={(e) =>
                        setMix({
                          difficulty: { ...mix.difficulty, [d]: clamp(e.target.value, row.count) },
                        })
                      }
                      className={SMALL}
                    />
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
                      max={row.count}
                      value={mix.styles[k] ?? 0}
                      onChange={(e) =>
                        setMix({ styles: { ...mix.styles, [k]: clamp(e.target.value, row.count) } })
                      }
                      className={SMALL}
                    />
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2">
                <span className="w-20 text-kiwi-muted">{t('creator.figures')}</span>
                <input
                  type="number"
                  min={0}
                  max={row.count}
                  value={mix.figures ?? ''}
                  placeholder={t('creator.any')}
                  onChange={(e) =>
                    setMix({
                      figures: e.target.value === '' ? null : clamp(e.target.value, row.count),
                    })
                  }
                  className={SMALL}
                />
              </label>
              {mixTooBig(row) && (
                <p role="alert" className="text-rose-600">
                  {t('creator.mixTooBig', { count: row.count })}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}
