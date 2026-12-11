import type { AnswerFormat } from '@kiwiteach/shared';
import type { KeyboardEventHandler, ReactNode, Ref } from 'react';
import { type MessageKey, t } from '../../../i18n';
import { useSkills } from '../../skills/use-skills';
import { GLYPHS, Glyph } from './glyphs';
import { skillIcon } from './skill-icon';

/** What the next answer uses: plain (Auto), a slide deck, a mind map, or one of the teacher's skills. */
export type AgentSkill = { kind: 'auto' } | { kind: 'format'; format: AnswerFormat } | SkillPick;
interface SkillPick {
  kind: 'skill';
  id: string;
  name: string;
}

export interface SkillOption {
  key: string;
  mention: string;
  name: string;
  desc: string;
  icon: ReactNode;
  pick: AgentSkill;
}

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);

/** The old School Agent's other skills (decision 0019), after slides and mind maps. */
const BUILT_IN = [
  { format: 'flashcards', name: 'skills.pick.flashcards', hint: 'skills.pick.flashcardsHint' },
  { format: 'lessonplan', name: 'skills.pick.lessonplan', hint: 'skills.pick.lessonplanHint' },
  { format: 'descriptive', name: 'skills.pick.descriptive', hint: 'skills.pick.descriptiveHint' },
  { format: 'calendar', name: 'skills.pick.calendar', hint: 'skills.pick.calendarHint' },
] as const;

/** The skills the composer offers: the built-in ones first, then the teacher's own. */
export function useSkillOptions(): SkillOption[] {
  const skills = useSkills();
  return [
    {
      key: 'slides',
      mention: 'slides',
      name: t('agent.skillSlides'),
      desc: t('agent.skillSlidesHint'),
      icon: <Glyph>{GLYPHS.slides}</Glyph>,
      pick: { kind: 'format', format: 'slides' },
    },
    {
      key: 'mindmap',
      mention: 'mindmap',
      name: t('agent.skillMindmap'),
      desc: t('agent.skillMindmapHint'),
      icon: <Glyph>{GLYPHS.mindmap}</Glyph>,
      pick: { kind: 'format', format: 'mindmap' },
    },
    ...BUILT_IN.map(({ format, name, hint }) => ({
      key: format,
      mention: format,
      name: t(name),
      desc: t(hint),
      icon: <img src={skillIcon(format)} alt="" className="size-5 rounded-[5px]" />,
      pick: { kind: 'format', format } as const,
    })),
    ...(skills.data?.skills ?? []).map((s) => ({
      key: s.id,
      mention: slug(s.name) || 'skill',
      name: s.name,
      desc: s.instructions.split('\n')[0] ?? '',
      icon: <Glyph>{GLYPHS.skill}</Glyph>,
      pick: { kind: 'skill', id: s.id, name: s.name } as const,
    })),
  ];
}

export const sameSkill = (a: AgentSkill, b: AgentSkill) =>
  a.kind === b.kind &&
  (a.kind !== 'format' || (b.kind === 'format' && a.format === b.format)) &&
  (a.kind !== 'skill' || (b.kind === 'skill' && a.id === b.id));

export function skillLabel(skill: AgentSkill): string {
  if (skill.kind === 'auto') return t('agent.auto');
  if (skill.kind === 'skill') return skill.name;
  if (skill.format === 'slides') return t('agent.skillSlides');
  if (skill.format === 'mindmap') return t('agent.skillMindmap');
  const built = BUILT_IN.find((b) => b.format === skill.format);
  return built ? t(built.name) : t('agent.auto');
}

/** Starter prompts, offered under Presets and after typing "/". */
export const PRESETS: { id: string; key: MessageKey }[] = [
  { id: 'plan-a-lesson', key: 'agent.preset.lesson' },
  { id: 'mcq-set', key: 'agent.preset.mcq' },
  { id: 'explain-simply', key: 'agent.preset.explain' },
  { id: 'marking-scheme', key: 'agent.preset.scheme' },
  { id: 'slide-deck', key: 'agent.preset.slides' },
  { id: 'chapter-mindmap', key: 'agent.preset.mindmap' },
  { id: 'worksheet', key: 'agent.preset.worksheet' },
  { id: 'homework-task', key: 'agent.preset.homework' },
];

/** "@sli" or "/pla" being typed at the end of the box: which menu to show and what to filter by. */
export function parseToken(
  draft: string,
): { kind: 'at' | 'slash'; query: string; start: number } | null {
  const match = /(^|\s)([@/])([\w-]*)$/.exec(draft);
  if (!match) return null;
  return {
    kind: match[2] === '@' ? 'at' : 'slash',
    query: (match[3] ?? '').toLowerCase(),
    start: match.index + (match[1] ?? '').length,
  };
}

/**
 * The floating menu above the composer. `ref` and `onKeyDown` come from
 * useMenuKeys when the menu takes focus; the chapter list, which has fields,
 * is a dialog rather than a menu.
 */
export function MenuShell({
  children,
  footer,
  ref,
  onKeyDown,
  role = 'menu',
  label,
}: {
  children: ReactNode;
  footer: string;
  ref?: Ref<HTMLDivElement>;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  role?: 'menu' | 'dialog';
  label?: string;
}) {
  const body = (
    <>
      {children}
      <div
        role="none"
        className="mt-1 border-kiwi-border border-t px-2 pt-1.5 pb-1 text-[11px] text-kiwi-faint"
      >
        {footer}
      </div>
    </>
  );
  const shell =
    'kiwi-pop-in absolute inset-x-0 bottom-full z-30 mb-2 rounded-[10px] bg-kiwi-surface p-1 text-left shadow-raised';
  return role === 'dialog' ? (
    <div ref={ref} role="dialog" aria-label={label} onKeyDown={onKeyDown} className={shell}>
      {body}
    </div>
  ) : (
    <div ref={ref} role="menu" aria-label={label} onKeyDown={onKeyDown} className={shell}>
      {body}
    </div>
  );
}

/** One menu row: icon, bold name, faint description, and something on the right. */
export function MenuRow({
  icon,
  name,
  desc,
  trailing,
  active,
  disabled,
  onPick,
  onHover,
  checked,
  submenu,
  rowId,
}: {
  icon: ReactNode;
  name: string;
  desc?: string;
  trailing?: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onPick: () => void;
  onHover?: () => void;
  /** Set for a choice among several: the row becomes a menuitemradio. */
  checked?: boolean;
  /** The row opens a submenu (or, for the chapter list, a dialog). */
  submenu?: 'menu' | 'dialog';
  /** Marks the row, so focus can come back to it from its submenu. */
  rowId?: string;
}) {
  return (
    <button
      type="button"
      {...(checked === undefined
        ? { role: 'menuitem' }
        : { role: 'menuitemradio', 'aria-checked': checked })}
      aria-haspopup={submenu}
      data-menu-row={rowId}
      tabIndex={-1}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onMouseEnter={onHover}
      onClick={onPick}
      className={`flex h-9 w-full items-center gap-2.5 rounded-[6px] px-2 text-left hover:bg-kiwi-hover focus-visible:bg-kiwi-hover focus-visible:outline-none disabled:opacity-40 ${active ? 'bg-kiwi-hover' : ''}`}
    >
      <span className="flex size-5.5 shrink-0 items-center justify-center text-kiwi-text-2">
        {icon}
      </span>
      <span className="shrink-0 font-medium text-[12.5px] text-kiwi-text">{name}</span>
      {desc && <span className="min-w-0 flex-1 truncate text-[12px] text-kiwi-faint">{desc}</span>}
      {trailing && <span className="ml-auto shrink-0 text-[12px] text-kiwi-faint">{trailing}</span>}
    </button>
  );
}

/** "‹ Skills": back to the first menu. A menu item, except in the chapter dialog. */
export function MenuBack({
  label,
  onBack,
  item = true,
}: {
  label: string;
  onBack: () => void;
  item?: boolean;
}) {
  return (
    <button
      type="button"
      role={item ? 'menuitem' : undefined}
      tabIndex={item ? -1 : undefined}
      data-menu-back=""
      onMouseDown={(e) => e.preventDefault()}
      onClick={onBack}
      aria-label={`${t('agent.back')}: ${label}`}
      className="flex w-full items-center gap-1.5 rounded-[6px] px-2 py-1.5 font-medium text-[11px] text-kiwi-faint hover:bg-kiwi-hover focus-visible:bg-kiwi-hover focus-visible:outline-none"
    >
      <Glyph size={13} strokeWidth={2.2}>
        {GLYPHS.back}
      </Glyph>
      {label}
    </button>
  );
}

export const Check = () => (
  <span className="text-kiwi-text">
    <Glyph size={13} strokeWidth={2.5}>
      {GLYPHS.check}
    </Glyph>
  </span>
);
