import type { AnswerFormat } from '@kiwiteach/shared';
import { ArrowUp, BookOpen, Puzzle, Square, X } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useRef, useState } from 'react';
import { t } from '../../i18n';
import { ChapterPicker } from '../question-bank/chapter-picker';
import { useBankChapters } from '../question-bank/use-bank';
import { pathForSection, usePath } from '../shell/route';
import { useSkills } from '../skills/use-skills';
import { MakePicker, PaperButton } from './made/make-picker';
import { PaperPanel } from './made/paper-panel';

export interface PickedChapter {
  id: string;
  name: string;
}

/** The question box: Enter sends, Shift+Enter starts a new line, Stop while answering. */
export function Composer({
  schoolId,
  text,
  onText,
  busy,
  onSend,
  onStop,
  chapter,
  onChapter,
  chapterLocked,
  skillId,
  onSkill,
  format,
  onFormat,
  paperChapter,
}: {
  schoolId: string;
  text: string;
  onText: (text: string) => void;
  busy: boolean;
  onSend: () => void;
  onStop: () => void;
  chapter: PickedChapter | null;
  onChapter: (chapter: PickedChapter | null) => void;
  /** An existing chat keeps the chapter it started with. */
  chapterLocked: boolean;
  /** The skill used for the next answer; null for none. */
  skillId: string | null;
  onSkill: (skillId: string | null) => void;
  format: AnswerFormat;
  onFormat: (format: AnswerFormat) => void;
  /** The chapter a class test would be made from (the chat's, or the one picked). */
  paperChapter: PickedChapter | null;
}) {
  const [picking, setPicking] = useState(false);
  const [paper, setPaper] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!busy && text.trim()) onSend();
  }
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!busy && text.trim()) onSend();
    }
  }

  return (
    <div className="grid gap-2">
      {picking && (
        <ChapterPanel
          schoolId={schoolId}
          onPick={(c) => {
            onChapter(c);
            setPicking(false);
            box.current?.focus();
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {paper && (
        <PaperPanel schoolId={schoolId} chapter={paperChapter} onClose={() => setPaper(false)} />
      )}
      <form
        onSubmit={submit}
        className="grid gap-2 rounded-2xl border border-kiwi-border-strong bg-kiwi-surface p-2 shadow-sm focus-within:border-brand-500"
      >
        <label htmlFor="chat-input" className="sr-only">
          {t('chat.inputLabel')}
        </label>
        <textarea
          id="chat-input"
          ref={box}
          rows={2}
          value={text}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={onKey}
          maxLength={8000}
          placeholder={t('chat.placeholder')}
          className="max-h-60 min-h-12 resize-none bg-transparent px-2 py-1.5 text-[15px] outline-none [field-sizing:content]"
        />
        <div className="flex flex-wrap items-center gap-2">
          {chapter ? (
            <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-brand-500/10 py-1 pr-1 pl-2.5 text-brand-700 text-xs dark:text-brand-500">
              <BookOpen aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{t('chat.chapter', { name: chapter.name })}</span>
              {!chapterLocked && (
                <button
                  type="button"
                  aria-label={t('chat.removeChapter')}
                  onClick={() => onChapter(null)}
                  className="rounded-full p-0.5 hover:bg-brand-500/20"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </span>
          ) : (
            !chapterLocked && (
              <button
                type="button"
                onClick={() => setPicking((p) => !p)}
                aria-expanded={picking}
                className="inline-flex items-center gap-1 rounded-full border border-kiwi-border px-2.5 py-1 text-kiwi-text-2 text-xs hover:bg-kiwi-hover"
              >
                <BookOpen aria-hidden="true" className="size-3.5" />
                {t('chat.useChapter')}
              </button>
            )
          )}
          <SkillPicker skillId={skillId} onSkill={onSkill} />
          <MakePicker format={format} onFormat={onFormat} />
          <PaperButton open={paper} onToggle={() => setPaper((p) => !p)} />
          {busy ? (
            <button
              type="button"
              onClick={onStop}
              aria-label={t('chat.stop')}
              className="ml-auto inline-flex size-9 items-center justify-center rounded-full bg-kiwi-text text-kiwi-bg hover:opacity-90"
            >
              <Square aria-hidden="true" className="size-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              aria-label={t('chat.send')}
              disabled={!text.trim()}
              className="ml-auto inline-flex size-9 items-center justify-center rounded-full bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-40"
            >
              <ArrowUp aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function ChapterPanel({
  schoolId,
  onPick,
  onClose,
}: {
  schoolId: string;
  onPick: (c: PickedChapter) => void;
  onClose: () => void;
}) {
  const bank = useBankChapters(schoolId);
  return (
    <section className="grid max-h-80 gap-2 overflow-y-auto rounded-2xl border border-kiwi-border bg-kiwi-surface p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium text-sm">{t('chat.pickChapter')}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.cancel')}
          className="rounded-lg p-1 hover:bg-kiwi-hover"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
      {bank.isPending ? (
        <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
      ) : !bank.data || bank.data.chapters.length === 0 ? (
        <p className="text-kiwi-muted text-sm">{t('chat.noChapters')}</p>
      ) : (
        <ChapterPicker
          bank={bank.data}
          chapterId={null}
          onPick={(c) => onPick({ id: c.id, name: c.name })}
        />
      )}
    </section>
  );
}

/** Switches one of the teacher's skills on for the chat, or links to make one. */
function SkillPicker({
  skillId,
  onSkill,
}: {
  skillId: string | null;
  onSkill: (skillId: string | null) => void;
}) {
  const skills = useSkills();
  const [, navigate] = usePath();
  const list = skills.data?.skills ?? [];
  if (skills.isPending || skills.isError) return null;
  if (list.length === 0) {
    return (
      <button
        type="button"
        onClick={() => navigate(pathForSection('skills'))}
        className="inline-flex items-center gap-1 rounded-full border border-kiwi-border px-2.5 py-1 text-kiwi-text-2 text-xs hover:bg-kiwi-hover"
      >
        <Puzzle aria-hidden="true" className="size-3.5" />
        {t('chat.manageSkills')}
      </button>
    );
  }
  const known = skillId !== null && list.some((s) => s.id === skillId);
  return (
    <label className="inline-flex min-w-0 items-center gap-1 rounded-full border border-kiwi-border py-0.5 pr-1 pl-2.5 text-kiwi-text-2 text-xs focus-within:border-brand-500">
      <Puzzle aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="sr-only">{t('chat.skill')}</span>
      <select
        value={known ? (skillId ?? '') : ''}
        onChange={(e) => onSkill(e.target.value || null)}
        className="min-w-0 max-w-40 truncate bg-transparent py-0.5 outline-none"
      >
        <option value="">{t('chat.noSkill')}</option>
        {list.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}
