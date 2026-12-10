import { Camera, CheckCircle2, FileDown, Flag, ScanLine, WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { KiwiScanLogoMark } from './ProductLogoMarks';
import { KIWISCAN_ACCENT } from './productContent';

/* ------------------------------------------------------------------ */
/* Hero visual: a phone locks onto an OMR sheet, a scan line sweeps,   */
/* detected bubbles light up (green = correct, red = wrong, amber =    */
/* flagged), then the score card pops. Loops forever, deterministic.   */
/* ------------------------------------------------------------------ */

const ROWS = 12;
const OPTIONS = ['A', 'B', 'C', 'D'] as const;

// Filled option per row (0-3), the answer key, and one deliberately ambiguous row.
const FILLED = [1, 3, 0, 2, 2, 1, 0, 3, 1, 2, 0, 3] as const;
const KEY = [1, 3, 0, 2, 1, 1, 0, 3, 1, 0, 0, 3] as const;
const DOUBLE_MARK_ROW = 7; // row index with two bubbles filled → flagged

type ScanPhase = 'aim' | 'lock' | 'sweep' | 'result';
const SCAN_PHASES: ScanPhase[] = ['aim', 'lock', 'sweep', 'result'];
const SCAN_MS: Record<ScanPhase, number> = { aim: 1200, lock: 700, sweep: 1900, result: 2600 };

export function KiwiScanHeroVisual() {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const phase = SCAN_PHASES[phaseIdx];

  useEffect(() => {
    const id = window.setTimeout(
      () => setPhaseIdx((i) => (i + 1) % SCAN_PHASES.length),
      SCAN_MS[phase],
    );
    return () => window.clearTimeout(id);
  }, [phase]);

  const locked = phase === 'lock' || phase === 'sweep' || phase === 'result';
  const sweeping = phase === 'sweep';
  const graded = phase === 'result';

  const score = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    FILLED.forEach((f, i) => {
      if (i === DOUBLE_MARK_ROW) return;
      if (f === KEY[i]) correct += 1;
      else wrong += 1;
    });
    return { correct, wrong, flagged: 1, marks: correct * 4 - wrong };
  }, []);

  return (
    <div className="relative mx-auto flex w-full max-w-[520px] items-center justify-center py-6">
      {/* Phone */}
      <div className="relative w-[268px] rounded-[2.2rem] border border-zinc-800 bg-zinc-950 p-2 shadow-[0_30px_70px_rgba(20,32,70,0.28)] sm:w-[292px]">
        <div
          className="absolute left-1/2 top-3 h-1.5 w-16 -translate-x-1/2 rounded-full bg-zinc-800"
          aria-hidden
        />
        <div
          className="relative overflow-hidden rounded-[1.7rem] bg-zinc-900"
          style={{ aspectRatio: '9 / 18.5' }}
        >
          {/* Camera view: paper */}
          <motion.div
            className="absolute inset-x-5 top-12 bottom-24 rounded-md bg-white shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
            animate={
              locked ? { rotate: 0, x: 0, y: 0, scale: 1 } : { rotate: -4, x: 6, y: 8, scale: 0.97 }
            }
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* corner markers */}
            {[
              'left-1.5 top-1.5',
              'right-1.5 top-1.5',
              'left-1.5 bottom-1.5',
              'right-1.5 bottom-1.5',
            ].map((pos) => (
              <span
                key={pos}
                className={`absolute ${pos} h-2.5 w-2.5 rounded-[2px] bg-zinc-900`}
                aria-hidden
              />
            ))}
            {/* header strip */}
            <div className="absolute inset-x-5 top-4 flex items-center justify-between">
              <span className="h-1.5 w-14 rounded bg-zinc-300" />
              <div className="flex gap-0.5">
                {[1, 0, 2, 1].map((d, i) => (
                  <span
                    key={i}
                    className="flex h-4 w-2.5 items-end justify-center rounded-[2px] bg-zinc-100"
                  >
                    <span
                      className="mb-px h-1 w-1 rounded-full bg-zinc-900"
                      style={{ opacity: d === 0 ? 0.25 : 1 }}
                    />
                  </span>
                ))}
              </div>
            </div>
            {/* bubble grid */}
            <div
              className="absolute inset-x-5 bottom-3 top-11 grid"
              style={{ gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: ROWS }).map((_, r) => (
                <div key={r} className="flex items-center gap-1.5">
                  <span className="w-4 text-[7px] font-bold leading-none text-zinc-500">
                    {r + 1}
                  </span>
                  <div className="flex flex-1 items-center justify-between pr-1">
                    {OPTIONS.map((opt, c) => {
                      const filled = FILLED[r] === c || (r === DOUBLE_MARK_ROW && c === 1);
                      const isKey = KEY[r] === c;
                      let ring = 'transparent';
                      if (graded) {
                        if (r === DOUBLE_MARK_ROW) ring = filled ? '#f59e0b' : 'transparent';
                        else if (filled && isKey) ring = '#16a34a';
                        else if (filled && !isKey) ring = '#dc2626';
                        else if (!filled && isKey) ring = '#16a34a55';
                      }
                      return (
                        <motion.span
                          key={opt}
                          className="relative flex h-[11px] w-[11px] items-center justify-center rounded-full border border-zinc-400 text-[6px] font-bold text-zinc-500"
                          animate={{
                            boxShadow:
                              ring === 'transparent'
                                ? '0 0 0 0px transparent'
                                : `0 0 0 2px ${ring}`,
                          }}
                          transition={{ duration: 0.25, delay: graded ? r * 0.04 : 0 }}
                        >
                          {filled ? (
                            <span className="absolute inset-px rounded-full bg-zinc-900" />
                          ) : (
                            opt
                          )}
                        </motion.span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* lock frame */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-x-4 top-11 bottom-23 rounded-lg"
            animate={{ opacity: locked ? 1 : 0.35, scale: locked ? 1 : 1.04 }}
            transition={{ duration: 0.4 }}
            style={{
              boxShadow: `inset 0 0 0 2px ${locked ? KIWISCAN_ACCENT : 'rgba(255,255,255,0.5)'}`,
            }}
          />

          {/* scan line */}
          <AnimatePresence>
            {sweeping ? (
              <motion.div
                key="scanline"
                aria-hidden
                className="pointer-events-none absolute inset-x-4 h-10"
                initial={{ top: '2.75rem', opacity: 0 }}
                animate={{ top: 'calc(100% - 8.25rem)', opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: SCAN_MS.sweep / 1000 - 0.2, ease: 'linear' }}
                style={{
                  background: `linear-gradient(to bottom, transparent, ${KIWISCAN_ACCENT}55 70%, ${KIWISCAN_ACCENT})`,
                  borderBottom: `2px solid ${KIWISCAN_ACCENT}`,
                }}
              />
            ) : null}
          </AnimatePresence>

          {/* status bar */}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-3 text-[10px] font-semibold text-white/80">
            <span className="flex items-center gap-1.5">
              <KiwiScanLogoMark className="h-4 w-4" />
              KiwiScan
            </span>
            <span className="flex items-center gap-1">
              <WifiOff className="h-3 w-3" aria-hidden />
              Offline
            </span>
          </div>

          {/* bottom sheet */}
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-zinc-950/95 px-4 pb-4 pt-3 text-white">
            <AnimatePresence mode="wait">
              {graded ? (
                <motion.div
                  key="result"
                  initial={{ y: 24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 12, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-white/70">
                      Roll 1021 · Unit test 3
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" aria-hidden />
                      Graded 0.8 s
                    </span>
                  </div>
                  <p className="mt-1 font-heading text-2xl font-semibold">
                    {score.marks} <span className="text-sm font-medium text-white/60">/ 48</span>
                  </p>
                  <div className="mt-1.5 flex gap-3 text-[10px] font-medium text-white/75">
                    <span className="text-emerald-300">{score.correct} correct</span>
                    <span className="text-red-300">{score.wrong} wrong</span>
                    <span className="text-amber-300">{score.flagged} flagged</span>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="hint"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-3"
                >
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full"
                    style={{ backgroundColor: `${KIWISCAN_ACCENT}33`, color: '#c4b5fd' }}
                  >
                    {sweeping ? (
                      <ScanLine className="h-4 w-4" aria-hidden />
                    ) : (
                      <Camera className="h-4 w-4" aria-hidden />
                    )}
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold">
                      {phase === 'aim' && 'Hold over the sheet'}
                      {phase === 'lock' && 'Sheet locked'}
                      {phase === 'sweep' && 'Reading 12 rows…'}
                    </p>
                    <p className="text-[10px] text-white/60">Batch mode · 23 of 42 sheets</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Floating flag card */}
      <motion.div
        aria-hidden
        className="absolute -right-2 top-1/2 hidden w-48 rounded-2xl border border-zinc-200 bg-white p-3 shadow-[0_18px_40px_rgba(20,32,70,0.14)] sm:block lg:-right-6"
        animate={{ opacity: graded ? 1 : 0, x: graded ? 0 : 10 }}
        transition={{ duration: 0.35, delay: graded ? 0.5 : 0 }}
      >
        <div className="flex items-center gap-2 text-amber-600">
          <Flag className="h-4 w-4" aria-hidden />
          <p className="text-[11px] font-semibold">Q8 · two marks</p>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-zinc-600">
          Options B and D filled. Tap to decide, or leave as zero.
        </p>
      </motion.div>

      {/* Floating export card */}
      <motion.div
        aria-hidden
        className="absolute -left-2 bottom-8 hidden w-44 rounded-2xl border border-zinc-200 bg-white p-3 shadow-[0_18px_40px_rgba(20,32,70,0.14)] sm:block lg:-left-6"
        animate={{ opacity: graded ? 1 : 0, x: graded ? 0 : -10 }}
        transition={{ duration: 0.35, delay: graded ? 0.9 : 0 }}
      >
        <div className="flex items-center gap-2 text-zinc-900">
          <FileDown className="h-4 w-4" aria-hidden />
          <p className="text-[11px] font-semibold">results.xlsx</p>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-zinc-600">
          42 students · rank, score, per-question
        </p>
      </motion.div>
    </div>
  );
}
