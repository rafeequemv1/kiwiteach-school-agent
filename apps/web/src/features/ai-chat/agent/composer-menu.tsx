import type { AnswerFormat } from '@kiwiteach/shared';
import type { ReactNode } from 'react';
import { type MessageKey, t } from '../../../i18n';
import { useSkills } from '../../skills/use-skills';
import { GLYPHS, Glyph } from './glyphs';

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

/** The skills the composer offers: slides and mind maps first, then the teacher's own. */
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
  return skill.format === 'slides' ? t('agent.skillSlides') : t('agent.skillMindmap');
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

/** The floating menu above the composer. */
export function MenuShell({ children, footer }: { children: ReactNode; footer: string }) {
  return (
    <div
      role="menu"
      className="kiwi-pop-in absolute inset-x-0 bottom-full z-30 mb-2 rounded-[10px] bg-kiwi-surface p-1 text-left shadow-raised"
    >
      {children}
      <div className="mt-1 border-kiwi-border border-t px-2 pt-1.5 pb-1 text-[11px] text-kiwi-faint">
        {footer}
      </div>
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
}: {
  icon: ReactNode;
  name: string;
  desc?: string;
  trailing?: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onPick: () => void;
  onHover?: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onMouseEnter={onHover}
      onClick={onPick}
      className={`flex h-9 w-full items-center gap-2.5 rounded-[6px] px-2 text-left hover:bg-kiwi-hover disabled:opacity-40 ${active ? 'bg-kiwi-hover' : ''}`}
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

/** "‹ Skills": back to the first menu. */
export function MenuBack({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onBack}
      aria-label={`${t('agent.back')}: ${label}`}
      className="flex w-full items-center gap-1.5 rounded-[6px] px-2 py-1.5 font-medium text-[11px] text-kiwi-faint hover:bg-kiwi-hover"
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
