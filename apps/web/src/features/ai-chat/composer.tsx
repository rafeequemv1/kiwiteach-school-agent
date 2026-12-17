import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { AttachButton, type Attachments, FileChips, useFileDrop } from './agent/attach-files';
import { composerButtons } from './agent/composer-buttons';
import {
  type AgentSkill,
  MenuRow,
  MenuShell,
  PRESETS,
  parseToken,
  sameSkill,
  skillLabel,
  useSkillOptions,
} from './agent/composer-menu';
import { GLYPHS, Glyph } from './agent/glyphs';
import { type Menu, PlusMenu } from './agent/plus-menu';
import { useDictation } from './agent/use-dictation';

export interface PickedChapter {
  id: string;
  name: string;
}

interface Row {
  key: string;
  name: string;
  desc: string;
  icon: ReactNode;
  pick: () => void;
}

/**
 * The old app's prompt bar. "hero" is the tall box centred under the greeting;
 * "dock" is the one-line pill at the bottom of a chat. + opens chapter, class
 * test, skills and presets; @ picks a skill and / a preset while typing.
 */
export function Composer({
  variant,
  schoolId,
  text,
  onText,
  busy,
  onSend,
  onStop,
  chapter,
  onChapter,
  chapterLocked,
  skill,
  onSkill,
  onOpenPaper,
  attachments,
}: {
  variant: 'hero' | 'dock';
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
  skill: AgentSkill;
  onSkill: (skill: AgentSkill) => void;
  onOpenPaper: () => void;
  /** Files for the next question (agent/attach-files.tsx). */
  attachments: Attachments;
}) {
  const hero = variant === 'hero';
  const [menu, setMenu] = useState<Menu | 'model' | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const options = useSkillOptions();
  const dictation = useDictation((spoken) => onText(text ? `${text} ${spoken}` : spoken));

  const token = !menu && !dismissed ? parseToken(text) : null;
  const before = token ? text.slice(0, token.start).trimEnd() : text;
  const rows: Row[] =
    token?.kind === 'at'
      ? options
          .filter(
            (o) =>
              !token.query ||
              o.mention.startsWith(token.query) ||
              o.name.toLowerCase().includes(token.query),
          )
          .map((o) => ({
            key: o.key,
            name: `@${o.mention}`,
            desc: o.desc,
            icon: o.icon,
            pick: () => {
              onSkill(o.pick);
              onText(before);
            },
          }))
      : token?.kind === 'slash'
        ? PRESETS.filter(
            (p) =>
              !token.query ||
              p.id.startsWith(token.query) ||
              t(p.key).toLowerCase().includes(token.query),
          ).map((p) => ({
            key: p.id,
            name: `/${p.id}`,
            desc: t(p.key),
            icon: <Glyph>{GLYPHS.clip}</Glyph>,
            pick: () => onText(t(p.key)),
          }))
        : [];
  const at = Math.min(active, Math.max(0, rows.length - 1));

  // A click outside closes the menus.
  useEffect(() => {
    if (!menu) return;
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [menu]);

  const canSend = !busy && !attachments.uploading && text.trim().length > 0;
  const drop = useFileDrop(attachments);
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (token && rows.length > 0) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((at + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length);
        return;
      }
      if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
        e.preventDefault();
        rows[at]?.pick();
        return;
      }
    }
    if (e.key === 'Escape') {
      setDismissed(true);
      setMenu(null);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) onSend();
    }
  }

  const buttons = composerButtons({
    hero,
    menu,
    onMenu: setMenu,
    focus: () => box.current?.focus(),
    dictation,
    busy,
    canSend,
    onSend,
    onStop,
  });
  const textarea = (
    <textarea
      id="chat-input"
      ref={box}
      rows={1}
      value={text}
      onChange={(e) => {
        onText(e.target.value);
        setDismissed(false);
        setActive(0);
        if (menu) setMenu(null);
      }}
      onKeyDown={onKey}
      maxLength={8000}
      aria-label={t('chat.inputLabel')}
      placeholder={hero ? t('agent.heroPlaceholder') : t('agent.dockPlaceholder')}
      className={`${hero ? 'order-first basis-full min-h-[68px] px-2 py-2 text-[14px] leading-5' : 'order-first basis-full min-h-9 px-2 py-2 text-[13px] leading-5 @lg:order-none @lg:min-h-7 @lg:flex-1 @lg:basis-0 @lg:px-1 @lg:py-1 pointer-coarse:@lg:min-h-9 pointer-coarse:@lg:py-2'} max-h-[min(15rem,40dvh)] w-full pointer-coarse:text-[16px] min-w-0 resize-none bg-transparent text-kiwi-text outline-none [field-sizing:content] [overflow-wrap:anywhere] placeholder:text-kiwi-faint`}
    />
  );

  const pills = [
    skill.kind !== 'auto' && {
      key: 'skill',
      label: skillLabel(skill),
      clear: () => onSkill({ kind: 'auto' }),
    },
    chapter && {
      key: 'chapter',
      label: t('chat.chapter', { name: chapter.name }),
      clear: chapterLocked ? null : () => onChapter(null),
    },
  ].filter((p): p is { key: string; label: string; clear: (() => void) | null } => Boolean(p));

  return (
    <div ref={root} className={`@container w-full ${hero ? 'max-w-2xl' : ''}`}>
      <div className="relative">
        {token && (
          <MenuShell
            footer={token.kind === 'slash' ? t('agent.slashFooter') : t('agent.skillsFooter')}
          >
            {rows.length === 0 ? (
              <div className="flex h-9 items-center px-2 text-[12px] text-kiwi-faint">
                {t('agent.noMatches', { query: token.query })}
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                {rows.map((r, i) => (
                  <MenuRow
                    key={r.key}
                    icon={r.icon}
                    name={r.name}
                    desc={r.desc}
                    active={i === at}
                    onHover={() => setActive(i)}
                    onPick={r.pick}
                  />
                ))}
              </div>
            )}
          </MenuShell>
        )}
        {menu && menu !== 'model' && (
          <PlusMenu
            menu={menu}
            onMenu={setMenu}
            schoolId={schoolId}
            chapter={chapter}
            chapterLocked={chapterLocked}
            onChapter={(c) => {
              onChapter(c);
              setMenu(null);
              box.current?.focus();
            }}
            skill={skill}
            options={options}
            onSkill={(s) => {
              onSkill(sameSkill(s, skill) ? { kind: 'auto' } : s);
              setMenu(null);
            }}
            onPreset={(prompt) => {
              onText(prompt);
              setMenu(null);
              box.current?.focus();
            }}
            onOpenPaper={() => {
              setMenu(null);
              onOpenPaper();
            }}
          />
        )}
        <div
          {...drop.props}
          className={`relative flex flex-col border bg-kiwi-surface transition-[border-color] duration-150 focus-within:border-kiwi-border-strong ${drop.over ? 'border-kiwi-border-strong border-dashed' : 'border-kiwi-border'} ${hero ? 'gap-2.5 rounded-[22px] p-3.5' : 'gap-1.5 rounded-[24px] p-1.5'}`}
        >
          <FileChips attachments={attachments} />
          {/* One row in both variants, so the textarea keeps its focus (and dictation
              its target) when the hero turns into the dock after the first question.
              A dock narrower than @lg gives the text its own row above the buttons; it
              measures the chat column, which the side panels can squeeze on any screen. */}
          <div
            className={
              hero
                ? 'flex flex-wrap items-center gap-x-1 gap-y-2.5'
                : 'flex flex-wrap items-end gap-1 @lg:flex-nowrap'
            }
          >
            {buttons.plus}
            <AttachButton
              attachments={attachments}
              round={hero ? 'rounded-[8px]' : 'rounded-full'}
            />
            {textarea}
            {buttons.model}
            <span className={hero ? 'flex-1' : 'flex-1 @lg:hidden'} />
            {buttons.mic}
            {buttons.send}
          </div>
        </div>
      </div>
      {pills.length > 0 && (
        <div className="mt-1.5 flex flex-nowrap items-center justify-end gap-1.5 overflow-x-auto px-0.5">
          {pills.map((p) => (
            <span
              key={p.key}
              className="inline-flex max-w-[14rem] items-center gap-1 rounded-full border border-kiwi-border bg-kiwi-surface px-2 py-0.5 font-medium text-[11px] text-kiwi-text-2"
            >
              <span className="min-w-0 truncate">{p.label}</span>
              {p.clear && (
                <button
                  type="button"
                  onClick={p.clear}
                  aria-label={t('agent.removePill', { name: p.label })}
                  className="-mr-1 rounded-full p-0.5 hover:bg-kiwi-hover hover:text-kiwi-text"
                >
                  <Glyph size={10} strokeWidth={2.5}>
                    {GLYPHS.x}
                  </Glyph>
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
