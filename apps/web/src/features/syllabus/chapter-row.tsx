import type { BankChapter, Exclusion } from '@kiwiteach/shared';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type * as z from 'zod';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { findExclusion, useChapterTopics, useToggleExclusion } from './use-syllabus';

/** A switch: on means "included in question selection". */
function Switch({
  on,
  disabled,
  label,
  onToggle,
}: {
  on: boolean;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`relative h-5 w-10 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? 'bg-emerald-500' : 'bg-kiwi-border-strong'}`}
    >
      <span
        className={`absolute top-1 size-3 rounded-full bg-white transition-all ${on ? 'left-6' : 'left-1'}`}
      />
    </button>
  );
}

/** One chapter: its switch, and its topics with their own switches when opened. */
export function ChapterRow({
  schoolId,
  chapter,
  classId,
  exclusions,
}: {
  schoolId: string;
  chapter: z.infer<typeof BankChapter>;
  classId: string | null;
  exclusions: Exclusion[];
}) {
  const [open, setOpen] = useState(false);
  const toggle = useToggleExclusion(schoolId);
  const own = findExclusion(exclusions, classId, chapter.id, null);
  // Left out for the whole school: a class cannot bring it back.
  const school = classId ? findExclusion(exclusions, null, chapter.id, null) : undefined;
  const included = !own && !school;

  function flip(existing: Exclusion | undefined, topic: string | null) {
    toggle.mutate(
      existing
        ? { kind: 'include', exclusion: existing }
        : { kind: 'exclude', classId, chapterId: chapter.id, topic },
    );
  }

  return (
    <li className="grid gap-2 px-3 py-2">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm"
        >
          {open ? (
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-kiwi-muted" />
          ) : (
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-kiwi-muted" />
          )}
          <span className={`min-w-0 truncate ${included ? '' : 'text-kiwi-muted line-through'}`}>
            {chapter.chapterNumber !== null && `${chapter.chapterNumber}. `}
            {chapter.name}
          </span>
          <span className="shrink-0 text-kiwi-muted text-xs">
            {t('syllabus.questions', { n: chapter.questionCount })}
          </span>
        </button>
        {school && <span className="text-kiwi-muted text-xs">{t('syllabus.bySchool')}</span>}
        <Switch
          on={included}
          disabled={toggle.isPending || school !== undefined}
          label={t('syllabus.includeChapter', { name: chapter.name })}
          onToggle={() => flip(own, null)}
        />
      </div>
      {toggle.isError && <p className="text-kiwi-danger text-xs">{failureText(toggle.error)}</p>}
      {open && (
        <Topics
          schoolId={schoolId}
          chapterId={chapter.id}
          classId={classId}
          exclusions={exclusions}
          chapterOff={!included}
          pending={toggle.isPending}
          onFlip={flip}
        />
      )}
    </li>
  );
}

function Topics({
  schoolId,
  chapterId,
  classId,
  exclusions,
  chapterOff,
  pending,
  onFlip,
}: {
  schoolId: string;
  chapterId: string;
  classId: string | null;
  exclusions: Exclusion[];
  chapterOff: boolean;
  pending: boolean;
  onFlip: (existing: Exclusion | undefined, topic: string) => void;
}) {
  const topics = useChapterTopics(schoolId, chapterId);
  if (topics.isPending)
    return <p className="pl-6 text-kiwi-muted text-xs">{t('common.loading')}</p>;
  if (topics.isError)
    return <p className="pl-6 text-kiwi-danger text-xs">{failureText(topics.error)}</p>;
  if (topics.data.topics.length === 0) {
    return <p className="pl-6 text-kiwi-muted text-xs">{t('syllabus.noTopics')}</p>;
  }
  return (
    <ul className="grid gap-1 pl-6">
      {topics.data.topics.map(({ topic, questionCount }) => {
        const own = findExclusion(exclusions, classId, chapterId, topic);
        const school = classId ? findExclusion(exclusions, null, chapterId, topic) : undefined;
        const on = !own && !school && !chapterOff;
        return (
          <li key={topic} className="flex items-center gap-3 text-sm">
            <span className={`min-w-0 flex-1 truncate ${on ? '' : 'text-kiwi-muted line-through'}`}>
              {topic}
            </span>
            <span className="text-kiwi-muted text-xs">{questionCount}</span>
            <Switch
              on={on}
              disabled={pending || chapterOff || school !== undefined || topic.length > 200}
              label={t('syllabus.includeTopic', { name: topic })}
              onToggle={() => onFlip(own, topic)}
            />
          </li>
        );
      })}
    </ul>
  );
}
