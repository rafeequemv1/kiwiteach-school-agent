import { CalendarCheck2, CalendarX2, Smartphone } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { landingTheme } from '../theme/landingTheme';
import { KiwiTableLogoMark } from './ProductLogoMarks';

/* ------------------------------------------------------------------ */
/* Hero visual: a live-looking timetable where a teacher goes absent   */
/* and KiwiTable slides a fair substitute into the slot.               */
/* ------------------------------------------------------------------ */

const PERIODS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'] as const;
const CLASSES = ['8A', '9B', '10A', '11 Sci', '12 Sci'] as const;

// teacher codes per class × period (compact, plausible)
const GRID: string[][] = [
  ['RJ', 'ANP', 'SKM', 'RJ', 'DPS', 'ANP'],
  ['SKM', 'RJ', 'ANP', 'DPS', 'RJ', 'SKM'],
  ['ANP', 'DPS', 'RJ', 'SKM', 'ANP', 'DPS'],
  ['DPS', 'SKM', 'DPS', 'ANP', 'SKM', 'RJ'],
  ['RJ', 'ANP', 'SKM', 'RJ', 'DPS', 'ANP'],
];

const ABSENT = 'RJ';
const SUBSTITUTE_CANDIDATES = [
  { code: 'MJ', name: 'M. Joseph', free: true, covers: 1, lost: 3, load: 'green' as const },
  { code: 'FTM', name: 'Fathima N.', free: true, covers: 4, lost: 1, load: 'yellow' as const },
  { code: 'KVN', name: 'K. Vinod', free: false, covers: 2, lost: 0, load: 'red' as const },
];

type Phase = 'idle' | 'absent' | 'suggest' | 'applied';
const PHASES: Phase[] = ['idle', 'absent', 'suggest', 'applied'];
const PHASE_MS: Record<Phase, number> = { idle: 1500, absent: 1600, suggest: 2600, applied: 2600 };

const LOAD_COLOR: Record<'green' | 'yellow' | 'red', string> = {
  green: '#22c55e',
  yellow: '#f2c44e',
  red: '#ef4444',
};

export function KiwiTableHeroVisual() {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const phase = PHASES[phaseIdx];

  useEffect(() => {
    const id = window.setTimeout(
      () => setPhaseIdx((i) => (i + 1) % PHASES.length),
      PHASE_MS[phase],
    );
    return () => window.clearTimeout(id);
  }, [phase]);

  const absentActive = phase !== 'idle';
  const applied = phase === 'applied';

  return (
    <div className="relative mx-auto w-full max-w-[560px] sm:pb-14">
      <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-[0_24px_60px_rgba(20,32,70,0.12)] md:p-5">
        {/* App bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <KiwiTableLogoMark className="h-7 w-7" />
            <div>
              <p className="text-[13px] font-semibold leading-none text-zinc-900">
                Monday · School view
              </p>
              <p className="mt-1 text-[11px] leading-none text-zinc-500">
                St. Mary's HSS · 5 classes shown
              </p>
            </div>
          </div>
          <AnimatePresence mode="wait">
            {absentActive ? (
              <motion.span
                key="absent-chip"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600"
              >
                <CalendarX2 className="h-3.5 w-3.5" aria-hidden />
                RJ on leave
              </motion.span>
            ) : (
              <motion.span
                key="ok-chip"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden />
                No clashes
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Timetable grid */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200">
          <div className="grid grid-cols-[52px_repeat(6,minmax(0,1fr))] bg-zinc-50 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            <div className="px-2 py-2">Class</div>
            {PERIODS.map((p) => (
              <div key={p} className="px-1 py-2 text-center">
                {p}
              </div>
            ))}
          </div>
          {GRID.map((row, r) => (
            <div
              key={CLASSES[r]}
              className="grid grid-cols-[52px_repeat(6,minmax(0,1fr))] border-t border-zinc-100 text-[11px] font-semibold"
            >
              <div className="flex items-center px-2 py-1.5 text-zinc-700">{CLASSES[r]}</div>
              {row.map((code, c) => {
                const isAbsentSlot = code === ABSENT;
                const showSub = isAbsentSlot && applied;
                const flagged = isAbsentSlot && absentActive && !applied;
                return (
                  <div key={`${r}-${c}`} className="px-1 py-1.5">
                    <motion.div
                      layout
                      animate={
                        flagged
                          ? { backgroundColor: '#fee2e2', color: '#b91c1c', scale: [1, 1.04, 1] }
                          : showSub
                            ? { backgroundColor: '#d7f5ef', color: '#0f766e', scale: 1 }
                            : { backgroundColor: '#f4f4f5', color: '#3f3f46', scale: 1 }
                      }
                      transition={{ duration: 0.4 }}
                      className="relative flex h-7 items-center justify-center overflow-hidden rounded-md"
                    >
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={showSub ? 'sub' : 'orig'}
                          initial={{ y: 12, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={{ y: -12, opacity: 0 }}
                          transition={{ duration: 0.28 }}
                          className={flagged ? 'line-through decoration-red-400' : ''}
                        >
                          {showSub ? 'MJ' : code}
                        </motion.span>
                      </AnimatePresence>
                    </motion.div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Substitution panel */}
        <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-zinc-900">
              Substitution · 4 periods to cover
            </p>
            <AnimatePresence mode="wait">
              <motion.p
                key={phase}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-[11px] font-medium text-zinc-500"
              >
                {phase === 'idle' && 'Waiting for attendance'}
                {phase === 'absent' && 'Finding free teachers…'}
                {phase === 'suggest' && 'Ranked by fairness'}
                {phase === 'applied' && 'Applied · teachers notified'}
              </motion.p>
            </AnimatePresence>
          </div>
          <ul className="mt-2 space-y-1.5">
            {SUBSTITUTE_CANDIDATES.map((t, i) => {
              const visible = phase === 'suggest' || phase === 'applied';
              const chosen = applied && i === 0;
              return (
                <motion.li
                  key={t.code}
                  initial={false}
                  animate={{
                    opacity: visible ? (t.free ? 1 : 0.5) : 0.35,
                    x: visible ? 0 : -6,
                    backgroundColor: chosen ? '#d7f5ef' : '#ffffff',
                  }}
                  transition={{ duration: 0.3, delay: visible ? i * 0.08 : 0 }}
                  className="flex items-center gap-2.5 rounded-xl border border-zinc-200 px-2.5 py-1.5 text-[11px]"
                >
                  <span
                    className="flex h-6 w-9 items-center justify-center rounded-md font-bold text-white"
                    style={{ backgroundColor: landingTheme.colors.navy }}
                  >
                    {t.code}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-zinc-800">
                    {t.name}
                  </span>
                  <span className="hidden text-zinc-500 sm:inline">
                    lost {t.lost} · covers {t.covers}
                  </span>
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: LOAD_COLOR[t.load] }}
                    aria-hidden
                  />
                  <span
                    className={`w-14 text-right font-semibold ${t.free ? 'text-emerald-600' : 'text-zinc-400'}`}
                  >
                    {chosen ? 'Assigned' : t.free ? 'Free P1' : 'Busy'}
                  </span>
                </motion.li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Floating teacher-phone card */}
      <motion.div
        aria-hidden
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: applied ? 1 : 0, y: applied ? 0 : 12 }}
        transition={{ duration: 0.35 }}
        className="absolute bottom-0 left-3 hidden w-60 rounded-2xl border border-zinc-200 bg-white p-3 shadow-[0_18px_40px_rgba(20,32,70,0.14)] sm:block"
      >
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-zinc-500" />
          <p className="text-[11px] font-semibold text-zinc-900">MJ · My schedule</p>
        </div>
        <p className="mt-1.5 text-[11px] text-zinc-600">
          New: <span className="font-semibold text-teal-700">P1 · 8A · Substitution</span> for RJ.
          Tap to view the class.
        </p>
      </motion.div>
    </div>
  );
}
