import type { SyllabusChapter } from '@kiwiteach/shared';
import { useMemo, useState } from 'react';
import { t } from '../../../i18n';
import { SELECT } from '../../question-bank/chapter-picker';
import { useCollections, useSyllabus } from '../../question-bank/tools/use-content';

export interface Scope {
  kbId: string | null;
  subjectName: string | null;
  chapterId: string | null;
  chapters: SyllabusChapter[];
}

/** Collection, subject and chapter, chosen in turn; the first of each is picked by default. */
export function useScope(): [Scope, (next: Partial<Scope>) => void] {
  const collections = useCollections();
  const [kbId, setKb] = useState<string | null>(null);
  const [subjectName, setSubject] = useState<string | null>(null);
  const [chapterId, setChapter] = useState<string | null>(null);
  const kb = kbId ?? collections.data?.collections[0]?.id ?? null;
  const syllabus = useSyllabus(kb);
  const all = syllabus.data?.chapters ?? [];
  const subjects = [...new Set(all.map((c) => c.subjectName ?? ''))].filter(Boolean);
  const subject =
    subjectName && subjects.includes(subjectName) ? subjectName : (subjects[0] ?? null);
  const chapters = useMemo(
    () => (syllabus.data?.chapters ?? []).filter((c) => (c.subjectName ?? '') === (subject ?? '')),
    [syllabus.data, subject],
  );
  const chapter =
    chapterId && chapters.some((c) => c.id === chapterId) ? chapterId : (chapters[0]?.id ?? null);
  return [
    { kbId: kb, subjectName: subject, chapterId: chapter, chapters },
    (next) => {
      if (next.kbId !== undefined) {
        setKb(next.kbId);
        setSubject(null);
        setChapter(null);
      }
      if (next.subjectName !== undefined) {
        setSubject(next.subjectName);
        setChapter(null);
      }
      if (next.chapterId !== undefined) setChapter(next.chapterId);
    },
  ];
}

/** The three selects. `chapter: false` hides the chapter (a whole subject). */
export function ScopePicker({
  scope,
  onChange,
  chapter = true,
}: {
  scope: Scope;
  onChange: (next: Partial<Scope>) => void;
  chapter?: boolean;
}) {
  const collections = useCollections();
  const syllabus = useSyllabus(scope.kbId);
  const subjects = [
    ...new Set((syllabus.data?.chapters ?? []).map((c) => c.subjectName ?? '')),
  ].filter(Boolean);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label={t('labs.collection')}
        className={`${SELECT} w-auto max-w-full`}
        value={scope.kbId ?? ''}
        onChange={(e) => onChange({ kbId: e.target.value })}
      >
        {(collections.data?.collections ?? []).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <select
        aria-label={t('labs.subject')}
        className={`${SELECT} w-auto max-w-full`}
        value={scope.subjectName ?? ''}
        onChange={(e) => onChange({ subjectName: e.target.value })}
      >
        {subjects.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {chapter && (
        <select
          aria-label={t('labs.chapter')}
          className={`${SELECT} w-auto max-w-full`}
          value={scope.chapterId ?? ''}
          onChange={(e) => onChange({ chapterId: e.target.value })}
        >
          {scope.chapters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.className ? `${c.className} · ` : ''}
              {c.name} ({c.questionCount})
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
