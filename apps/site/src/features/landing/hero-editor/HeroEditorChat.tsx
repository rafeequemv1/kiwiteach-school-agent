import {
  ArrowUp,
  BarChart3,
  ChevronLeft,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Mic,
  MonitorPlay,
  Paperclip,
  Plus,
  Puzzle,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import { delay, skillIcon } from './heroBits';
import type { HeroScene } from './heroScenes';

/** The app's left panel (apps/web/src/features/shell/sidebar.tsx), as a teacher sees it. */
const NAV = [
  { label: 'Overview', Icon: LayoutDashboard },
  { label: 'Class Tests', Icon: FileText },
  { label: 'Online Tests', Icon: MonitorPlay },
  { label: 'Students', Icon: Users },
  { label: 'Reports', Icon: BarChart3 },
  { label: 'Skills', Icon: Puzzle },
];

const CHATS = [
  'Laws of Motion · Batch B2',
  'Class 10 light test',
  'Photosynthesis slides',
  'Osmosis revision cards',
  'Atoms lesson, Class 9',
];

export function HeroSidebar() {
  return (
    <div
      aria-hidden="true"
      className="hidden h-full min-h-0 shrink-0 flex-col border-zinc-200 border-r bg-white px-2.5 pt-3 pb-2.5 md:flex md:w-[4.25rem] lg:w-[15.5rem]"
    >
      <div className="mb-3 flex items-center gap-1.5 max-lg:flex-col">
        <span className="flex min-w-0 flex-1 items-center gap-2.5 p-1">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-indigo-500 text-[13px] font-semibold text-white shadow-sm">
            S
          </span>
          <span className="min-w-0 flex-1 max-lg:hidden">
            <span className="block truncate text-[13px] leading-tight font-semibold tracking-tight">
              Sunrise Public School
            </span>
            <span className="block truncate text-[11px] leading-tight text-zinc-500">
              Teacher workspace
            </span>
          </span>
        </span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 max-lg:hidden">
          <ChevronLeft className="size-4" />
        </span>
      </div>
      <span className="mb-1.5 flex shrink-0 items-center gap-2 overflow-hidden rounded-xl border border-zinc-200 bg-white text-[13px] font-semibold shadow-sm max-lg:mx-auto max-lg:size-9 max-lg:justify-center lg:w-full lg:px-2.5 lg:py-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white">
          <Plus className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate max-lg:hidden">New chat</span>
        <kbd className="shrink-0 rounded-md border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-zinc-500 max-lg:hidden">
          Ctrl K
        </kbd>
      </span>
      <p className="mb-0.5 px-1 text-[10px] font-medium tracking-[0.08em] text-zinc-500 uppercase max-lg:hidden">
        Workspace
      </p>
      <ul className="mb-1.5 flex flex-col gap-px max-lg:items-center">
        {NAV.map(({ label, Icon }) => (
          <li
            key={label}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-zinc-700 max-lg:justify-center max-lg:px-0"
          >
            <Icon className="size-4 shrink-0 opacity-85" />
            <span className="min-w-0 flex-1 truncate max-lg:hidden">{label}</span>
          </li>
        ))}
      </ul>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden max-lg:hidden">
        <span className="mb-1.5 flex h-8 shrink-0 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2 text-[12px] text-zinc-400">
          <Search className="size-3.5 shrink-0 text-zinc-500" />
          <span className="flex-1">Search chats</span>
          <kbd className="flex size-4 items-center justify-center rounded border border-zinc-200 font-sans text-[10px]">
            /
          </kbd>
        </span>
        <p className="mb-0.5 px-1 text-[10px] font-medium tracking-[0.08em] text-zinc-500 uppercase">
          Chats
        </p>
        <ul>
          {CHATS.map((title, i) => (
            <li
              key={title}
              className={`flex items-center gap-2 rounded-lg px-2 py-2 text-[12.5px] ${i === 0 ? 'bg-zinc-900/[0.06] font-medium text-zinc-900' : 'text-zinc-700'}`}
            >
              <MessageSquare className="size-3.5 shrink-0 opacity-70" />
              <span className="min-w-0 flex-1 truncate">{title}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-auto flex items-center gap-2.5 border-zinc-200 border-t p-1.5 pt-2 max-lg:justify-center">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-zinc-200 bg-white text-zinc-500">
          <Settings className="size-4" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium max-lg:hidden">
          Settings
        </span>
      </div>
    </div>
  );
}

function Exchange({ scene, animate }: { scene: HeroScene; animate: boolean }) {
  const anim = (ms: number) => (animate ? { className: 'he-in', style: delay(ms) } : {});
  const user = anim(420);
  const reply = anim(660);
  return (
    <>
      <div className="flex justify-end">
        <p
          className={`ml-8 rounded-2xl rounded-br-md bg-zinc-200 px-3.5 py-2.5 text-[12px] leading-relaxed lg:text-[12.5px] ${user.className ?? ''}`}
          style={user.style}
        >
          {scene.prompt}
        </p>
      </div>
      <div
        className={`mr-2 grid min-w-0 gap-2 rounded-2xl rounded-bl-md px-3.5 py-1.5 text-[12px] leading-relaxed lg:text-[12.5px] ${reply.className ?? ''}`}
        style={reply.style}
      >
        <p>{scene.reply}</p>
        {scene.card && (
          <span className="flex w-full max-w-sm items-center gap-3 rounded-xl max-md:hidden border border-zinc-200 bg-white p-2.5 text-left">
            <img
              src={skillIcon(scene.card.icon)}
              alt=""
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-[9px]"
            />
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-[12.5px] font-semibold">{scene.card.title}</span>
              <span className="truncate text-[11px] text-zinc-500">
                {scene.card.line} · Open in panel
              </span>
            </span>
          </span>
        )}
      </div>
    </>
  );
}

/** The chat beside the panel: the last exchange, the new one arriving, and the docked composer. */
export function HeroChat({
  scene,
  previous,
  animate,
}: {
  scene: HeroScene;
  previous: HeroScene | null;
  animate: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="flex h-[236px] min-h-0 shrink-0 flex-col border-zinc-200 max-md:border-b md:h-full md:w-[40%] md:min-w-[18rem] md:border-r"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden px-3 pt-3 md:pt-12">
        <div
          key={scene.prompt}
          className={`absolute inset-x-3 bottom-3 flex flex-col gap-3 ${animate ? 'he-rise' : ''}`}
        >
          {previous && (
            <div className="flex flex-col gap-3 opacity-80 max-md:hidden">
              <Exchange scene={previous} animate={false} />
            </div>
          )}
          <Exchange scene={scene} animate={animate} />
        </div>
      </div>
      <div className="shrink-0 border-zinc-200 border-t bg-white px-3 py-2.5 md:py-3">
        <div className="mb-1.5 flex items-center justify-between gap-2 max-md:hidden">
          <span className="flex min-w-0 items-center gap-2">
            <svg width={16} height={16} viewBox="0 0 22 22" aria-hidden="true" className="shrink-0">
              <circle cx="11" cy="11" r="8" fill="none" stroke="#e4e4e7" strokeWidth="3" />
              <circle
                cx="11"
                cy="11"
                r="8"
                fill="none"
                stroke="#6366f1"
                strokeWidth="3"
                strokeDasharray="50.3"
                strokeDashoffset="42"
                transform="rotate(-90 11 11)"
              />
            </svg>
            <span className="min-w-0 truncate text-[10px] text-zinc-400">
              AI can make mistakes. Check facts before using them in class.
            </span>
          </span>
          <span className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700">
            Clear
          </span>
        </div>
        <div className="flex items-end gap-1 rounded-[24px] border border-zinc-200 bg-white p-1.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-zinc-400">
            <Plus className="size-4" strokeWidth={2} />
          </span>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-zinc-400">
            <Paperclip className="size-3.5" />
          </span>
          <span className="relative min-h-7 min-w-0 flex-1 overflow-hidden px-1 py-[5px] text-[13px] leading-[18px]">
            {animate ? (
              <>
                <span
                  key={`t-${scene.prompt}`}
                  className="he-type-done absolute inset-x-1 truncate"
                >
                  <span className="he-type block truncate">{scene.prompt}</span>
                </span>
                <span
                  key={`p-${scene.prompt}`}
                  className="he-placeholder block truncate text-zinc-400"
                >
                  Ask, type @ for a skill, or / for a preset…
                </span>
              </>
            ) : (
              <span className="block truncate text-zinc-400">
                Ask, type @ for a skill, or / for a preset…
              </span>
            )}
          </span>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-zinc-400">
            <Mic className="size-3.5" />
          </span>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-zinc-300 text-zinc-700">
            <ArrowUp className="size-4" strokeWidth={2.4} />
          </span>
        </div>
      </div>
    </div>
  );
}
