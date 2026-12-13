import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { delay, skillIcon } from './heroBits';
import { scheduledDay } from './heroScenes';

/**
 * The Lesson, Calendar and Saved tabs as the app draws them
 * (ai-chat/made/lesson-plan.tsx, calendar-pane.tsx, agent/saved-panel.tsx).
 */

const SMALL =
  'inline-flex h-6 shrink-0 items-center justify-center gap-1 rounded-md border border-zinc-200 bg-white px-1.5 text-[10.5px] font-medium text-zinc-700';

const ACTIVITIES = [
  {
    min: 5,
    name: 'Warm-up',
    what: 'Ask: when ice melts in a sealed bottle, does its mass change?',
  },
  {
    min: 10,
    name: 'Demo',
    what: 'Barium chloride and sodium sulphate solutions in a sealed flask: weigh before and after mixing.',
  },
  {
    min: 15,
    name: 'Explain',
    what: 'Law of conservation of mass; law of constant proportions with water, H : O = 1 : 8 by mass.',
  },
  { min: 10, name: 'Check', what: 'Exit ticket: three MCQs and one numerical on 18 g of water.' },
];

export function LessonPlanArtifact() {
  return (
    <figure className="grid min-w-0 gap-2.5">
      <div className="rounded-xl border border-zinc-200 bg-white p-4 text-slate-900">
        <article className="grid gap-2.5 text-[12px] leading-relaxed">
          <header className="border-black border-b-[1.5pt] pb-1.5">
            <h3 className="text-[15px] font-bold">
              Atoms and Molecules: Laws of Chemical Combination
            </h3>
            <p className="text-[11px] text-slate-600">Class: 9 · Subject: Science · 40 minutes</p>
          </header>
          <section className="he-in grid gap-1" style={delay(700)}>
            <h4 className="text-[12.5px] font-semibold">Objectives</h4>
            <ul className="list-disc pl-4 text-[11.5px]">
              <li>State the law of conservation of mass and test it with a sealed reaction.</li>
              <li>Use the law of constant proportions to find the mass of oxygen in water.</li>
            </ul>
          </section>
          <section className="he-in grid gap-1" style={delay(790)}>
            <h4 className="text-[12.5px] font-semibold">Activities</h4>
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-slate-300 border-b">
                  <th className="w-9 py-1 pr-2 font-semibold">Min</th>
                  <th className="w-16 py-1 pr-2 font-semibold">Activity</th>
                  <th className="py-1 font-semibold">What happens</th>
                </tr>
              </thead>
              <tbody>
                {ACTIVITIES.map((a) => (
                  <tr key={a.name} className="border-slate-200 border-b align-top">
                    <td className="py-1 pr-2 tabular-nums">{a.min}</td>
                    <td className="py-1 pr-2 font-medium">{a.name}</td>
                    <td className="py-1">{a.what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <p className="he-in text-[11px]" style={delay(880)}>
            <b>Homework:</b> NCERT Exercise 3.1, questions 1 and 2.
          </p>
        </article>
      </div>
    </figure>
  );
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthWeeks(year: number, month: number) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const weeks: Date[][] = [];
  for (let w = 0; w < 6; w += 1) {
    const week = Array.from(
      { length: 7 },
      (_, d) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d),
    );
    if (w > 3 && week[0] && week[0].getMonth() !== month) break;
    weeks.push(week);
  }
  return weeks;
}

export function CalendarArtifact({ now = new Date() }: { now?: Date }) {
  const friday = scheduledDay(now);
  const month = friday.getMonth();
  const at = (offset: number) => {
    const d = new Date(friday);
    d.setDate(d.getDate() + offset);
    return d.toDateString();
  };
  const events: Record<string, { name: string; kind: 'paper' | 'online'; fresh?: boolean }[]> = {
    [at(-9)]: [{ name: 'Unit test · Chemistry', kind: 'paper' }],
    [at(-2)]: [{ name: 'Mock test 3 · NEET', kind: 'online' }],
    [at(0)]: [{ name: 'Laws of Motion', kind: 'paper', fresh: true }],
    [at(4)]: [{ name: 'Light · written test', kind: 'paper' }],
  };
  const label = friday.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const today = now.toDateString();
  return (
    <section className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-2">
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold">Calendar</p>
          <p className="truncate text-[10.5px] text-zinc-500">
            Class tests on their day and online exams when they open
          </p>
        </div>
        <div className="flex items-center gap-1">
          <span className={SMALL}>
            <RefreshCw className="size-3" />
          </span>
          <span className={`${SMALL} max-md:hidden`}>Class Tests</span>
          <span className={SMALL}>
            <ChevronLeft className="size-3" />
          </span>
          <span className="min-w-[6.5rem] text-center text-[11.5px] font-medium">{label}</span>
          <span className={SMALL}>
            <ChevronRight className="size-3" />
          </span>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-zinc-200 bg-white">
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr className="border-zinc-200 border-b bg-zinc-100 text-center text-[9.5px] font-medium text-zinc-500">
              {WEEKDAYS.map((d) => (
                <th key={d} className="py-1 font-medium">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthWeeks(friday.getFullYear(), month).map((week) => (
              <tr
                key={week[0]?.toDateString()}
                className="border-zinc-200 border-b last:border-b-0"
              >
                {week.map((date) => {
                  const items = events[date.toDateString()] ?? [];
                  const inMonth = date.getMonth() === month;
                  return (
                    <td
                      key={date.toDateString()}
                      className={`h-[52px] border-zinc-200 border-r p-0.5 align-top last:border-r-0 ${inMonth ? '' : 'bg-zinc-50'}`}
                    >
                      <div
                        className={`text-right text-[9.5px] font-medium ${date.toDateString() === today ? 'text-indigo-600' : inMonth ? 'text-zinc-500' : 'text-zinc-300'}`}
                      >
                        {date.getDate()}
                      </div>
                      {items.map((item) => (
                        <div
                          key={item.name}
                          className={`mt-0.5 truncate rounded border px-1 py-0.5 text-[8.5px] font-medium text-slate-800 ${item.kind === 'paper' ? 'border-sky-200 bg-sky-50' : 'border-violet-200 bg-violet-50'} ${item.fresh ? 'he-in ring-2 ring-sky-400' : ''}`}
                          style={item.fresh ? delay(900) : undefined}
                        >
                          {item.name}
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const SAVED = [
  { icon: 'presentation', title: 'Photosynthesis in Higher Plants', kind: 'Slides', when: 'Today' },
  { icon: 'mindmap', title: 'Cell: The Unit of Life', kind: 'Mind map', when: 'Today' },
  { icon: 'chart', title: 'Batch B2 · Mock test 3 scores', kind: 'Chart', when: 'Yesterday' },
  {
    icon: 'presentation',
    title: 'Laws of Motion: Newton’s three laws',
    kind: 'Slides',
    when: 'Mon',
  },
  {
    icon: 'mindmap',
    title: 'Chemical Bonding and Molecular Structure',
    kind: 'Mind map',
    when: 'Mon',
  },
];

export function SavedArtifact() {
  return (
    <ul className="grid gap-1.5">
      {SAVED.map((o, i) => (
        <li
          key={o.title}
          className="he-in flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-white p-2"
          style={delay(600 + i * 70)}
        >
          <img
            src={skillIcon(o.icon)}
            alt=""
            width={32}
            height={32}
            className="size-8 shrink-0 rounded-[8px]"
          />
          <span className="grid min-w-0">
            <span className="truncate text-[12.5px] font-semibold">{o.title}</span>
            <span className="text-[11px] text-zinc-500">
              {o.kind} · {o.when}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
