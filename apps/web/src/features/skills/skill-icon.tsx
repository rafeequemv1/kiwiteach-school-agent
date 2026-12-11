import {
  FileText,
  Lightbulb,
  ListChecks,
  type LucideIcon,
  NotebookPen,
  Puzzle,
} from 'lucide-react';

/** The old skills list had a coloured app-style tile per skill; the examples get their own. */
const TILES: Record<string, { icon: LucideIcon; tone: string }> = {
  'Lesson plan': { icon: NotebookPen, tone: 'bg-violet-500' },
  Worksheet: { icon: FileText, tone: 'bg-blue-500' },
  'Explain simply': { icon: Lightbulb, tone: 'bg-amber-500' },
  'CBSE question paper': { icon: ListChecks, tone: 'bg-teal-500' },
};

const CUSTOM = { icon: Puzzle, tone: 'bg-zinc-500' };

export function SkillIcon({ name }: { name: string }) {
  const { icon: Icon, tone } = TILES[name] ?? CUSTOM;
  return (
    <div
      className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] text-white ${tone}`}
    >
      <Icon aria-hidden="true" className="size-5" />
    </div>
  );
}

/** Small capitalised tag after a skill's name ("Core" / "Optional" in the old list). */
export function SkillBadge({ children }: { children: string }) {
  return (
    <span className="rounded bg-kiwi-hover px-1.5 py-0.5 font-medium text-[10px] text-kiwi-muted uppercase tracking-wide">
      {children}
    </span>
  );
}
