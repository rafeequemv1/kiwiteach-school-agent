import { motion } from 'motion/react';

export const INK = '#063F40';
export const TEAL = '#007A73';
export const LIME = '#C4EB68';
export const MINT = '#DFF3E5';

const LOOP = {
  duration: 3.2,
  repeat: Infinity,
  repeatDelay: 0.9,
  ease: [0.22, 1, 0.36, 1] as const,
};

/* ------------------------------------------------------------------ */
/* Mini previews — one per skill, each a small looping illustration.   */
/* ------------------------------------------------------------------ */

export function PresentationPreview() {
  return (
    <div className="relative h-full w-full">
      <div
        className="absolute inset-x-5 top-4 h-[64%] rounded-md border border-[#dbe5e1] bg-white/60"
        aria-hidden
      />
      <div
        className="absolute inset-x-3 top-2 h-[64%] rounded-md border border-[#dbe5e1] bg-white/85"
        aria-hidden
      />
      <div className="absolute inset-x-1 top-0 flex h-[70%] flex-col gap-1.5 rounded-md border border-[#cfdcd7] bg-white p-2.5 shadow-xs">
        <div className="h-1.5 w-1/2 rounded-full" style={{ background: INK }} />
        <div className="mt-0.5 grid flex-1 grid-cols-[1fr_auto] gap-2">
          <div className="space-y-1">
            <div className="h-1 w-full rounded-full bg-[#d9e3df]" />
            <div className="h-1 w-5/6 rounded-full bg-[#d9e3df]" />
            <div className="h-1 w-2/3 rounded-full bg-[#d9e3df]" />
          </div>
          <div className="flex items-end gap-[3px]">
            {[0.5, 0.85, 0.65, 1].map((h, i) => (
              <motion.span
                key={i}
                className="block w-[5px] rounded-[2px]"
                style={{ background: i === 3 ? LIME : TEAL, height: `${h * 26}px`, originY: 1 }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: [0, 1, 1, 0] }}
                transition={{ ...LOOP, delay: i * 0.12, times: [0, 0.3, 0.8, 1] }}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="absolute bottom-0 left-1 flex gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <motion.span
            key={i}
            className="block h-[3px] w-4 rounded-full"
            style={{ background: '#cfdcd7' }}
            animate={{ background: ['#cfdcd7', INK, '#cfdcd7'] }}
            transition={{
              duration: 3.2,
              repeat: Infinity,
              repeatDelay: 0.9,
              delay: 0.3 + i * 0.6,
              times: [0, 0.2, 1],
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function MindmapPreview() {
  const branches = [
    { x: 18, y: 12 },
    { x: 84, y: 14 },
    { x: 14, y: 46 },
    { x: 88, y: 48 },
  ];
  return (
    <div className="relative h-full w-full">
      <svg viewBox="0 0 100 56" className="absolute inset-0 h-full w-full" aria-hidden>
        {branches.map((b, i) => (
          <motion.path
            key={i}
            d={`M50 28 Q ${(50 + b.x) / 2} ${(28 + b.y) / 2 + (i % 2 ? 8 : -8)} ${b.x} ${b.y}`}
            stroke="#9fc7bd"
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: [0, 1, 1, 0] }}
            transition={{ ...LOOP, delay: 0.15 + i * 0.12, times: [0, 0.35, 0.8, 1] }}
          />
        ))}
      </svg>
      {branches.map((b, i) => (
        <motion.span
          key={i}
          className="absolute block h-[11px] w-[22px] rounded-full border border-[#cfdcd7] bg-white shadow-xs"
          style={{ left: `${b.x}%`, top: `${(b.y / 56) * 100}%`, x: '-50%', y: '-50%' }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }}
          transition={{ ...LOOP, delay: 0.4 + i * 0.12, times: [0, 0.25, 0.8, 1] }}
        />
      ))}
      <span
        className="absolute left-1/2 top-1/2 grid h-[18px] w-[38px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[7px] font-extrabold text-white"
        style={{ background: INK }}
      >
        Chapter
      </span>
    </div>
  );
}

export function McqPreview() {
  return (
    <div className="h-full w-full rounded-md border border-[#cfdcd7] bg-white p-2.5 shadow-xs">
      <div className="h-1.5 w-2/3 rounded-full" style={{ background: INK }} />
      <div className="mt-2 space-y-1.5">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-1.5">
            <span className="text-[6px] font-bold text-[#81908d]">{row + 1}.</span>
            <span className="h-1 flex-1 rounded-full bg-[#d9e3df]" />
            {['A', 'B', 'C', 'D'].map((opt, i) => {
              const filled = (row + i) % 4 === 1;
              return (
                <motion.span
                  key={opt}
                  className="grid size-[9px] place-items-center rounded-full border text-[5px] font-bold"
                  style={{ borderColor: '#b9cbc5', color: '#81908d' }}
                  animate={
                    filled
                      ? {
                          background: ['#ffffff', INK, INK, '#ffffff'],
                          color: ['#81908d', '#ffffff', '#ffffff', '#81908d'],
                        }
                      : undefined
                  }
                  transition={{ ...LOOP, delay: 0.3 + row * 0.35, times: [0, 0.25, 0.8, 1] }}
                >
                  {opt}
                </motion.span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DescriptivePreview() {
  return (
    <div className="h-full w-full rounded-md border border-[#cfdcd7] bg-white p-2.5 shadow-xs">
      <div className="flex items-center justify-between">
        <div className="h-1.5 w-1/2 rounded-full" style={{ background: INK }} />
        <span
          className="rounded-sm px-1 text-[6px] font-extrabold"
          style={{ background: MINT, color: INK }}
        >
          5 marks
        </span>
      </div>
      <div className="mt-2 space-y-1.5">
        {[1, 0.92, 0.7].map((w, i) => (
          <motion.span
            key={i}
            className="block h-1 rounded-full bg-[#d9e3df]"
            style={{ width: `${w * 100}%`, originX: 0 }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: [0, 1, 1, 0] }}
            transition={{ ...LOOP, delay: 0.2 + i * 0.18, times: [0, 0.3, 0.8, 1] }}
          />
        ))}
      </div>
      <div className="mt-2.5 space-y-1.5 border-t border-dashed border-[#dbe5e1] pt-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="block h-px w-full bg-[#e3ebe8]" />
        ))}
      </div>
    </div>
  );
}

export function LessonPlanPreview() {
  const rows = [
    { label: 'Warm-up', min: '5m', w: 0.28 },
    { label: 'Teach', min: '20m', w: 0.7 },
    { label: 'Practice', min: '10m', w: 0.5 },
    { label: 'Recap', min: '5m', w: 0.3 },
  ];
  return (
    <div className="h-full w-full rounded-md border border-[#cfdcd7] bg-white p-2.5 shadow-xs">
      <div className="space-y-[6px]">
        {rows.map((r, i) => (
          <div
            key={r.label}
            className="grid grid-cols-[34px_1fr_16px] items-center gap-1.5 text-[6px] font-bold"
          >
            <span className="text-[#5f706d]">{r.label}</span>
            <span className="h-[7px] overflow-hidden rounded-full bg-[#eef3f1]">
              <motion.span
                className="block h-full rounded-full"
                style={{
                  width: `${r.w * 100}%`,
                  background: i === 1 ? TEAL : i === 2 ? LIME : '#b9d6cf',
                  originX: 0,
                }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: [0, 1, 1, 0] }}
                transition={{ ...LOOP, delay: 0.15 + i * 0.15, times: [0, 0.3, 0.8, 1] }}
              />
            </span>
            <span className="text-right text-[#81908d]">{r.min}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FlashcardsPreview() {
  return (
    <div className="relative h-full w-full perspective-[400px]">
      <div
        className="absolute left-1/2 top-1/2 h-[46px] w-[74px] translate-x-[-42%] translate-y-[-42%] rotate-6 rounded-md border border-[#dbe5e1] bg-white/70"
        aria-hidden
      />
      <div
        className="absolute left-1/2 top-1/2 h-[46px] w-[74px] translate-x-[-46%] translate-y-[-46%] rotate-3 rounded-md border border-[#dbe5e1] bg-white/85"
        aria-hidden
      />
      <motion.div
        className="absolute left-1/2 top-1/2 h-[46px] w-[74px] rounded-md border border-[#cfdcd7] shadow-xs transform-3d"
        style={{ x: '-50%', y: '-50%' }}
        animate={{ rotateY: [0, 0, 180, 180, 360] }}
        transition={{
          duration: 4.2,
          repeat: Infinity,
          times: [0, 0.35, 0.5, 0.85, 1],
          ease: 'easeInOut',
        }}
      >
        <div className="absolute inset-0 grid place-items-center rounded-md bg-white p-2 backface-hidden">
          <span className="text-[7px] font-extrabold" style={{ color: INK }}>
            Q · Ohm&apos;s law?
          </span>
        </div>
        <div
          className="absolute inset-0 grid place-items-center rounded-md p-2 backface-hidden transform-[rotateY(180deg)]"
          style={{ background: INK }}
        >
          <span className="text-center text-[7px] font-bold leading-tight text-white">
            V = I × R
          </span>
        </div>
      </motion.div>
    </div>
  );
}

export function CalendarPreview() {
  const cells = Array.from({ length: 28 }, (_, i) => i + 1);
  const marked = new Set([4, 11, 18]);
  return (
    <div className="h-full w-full rounded-md border border-[#cfdcd7] bg-white p-2 shadow-xs">
      <div className="flex items-center justify-between px-0.5">
        <span className="text-[6px] font-extrabold" style={{ color: INK }}>
          October
        </span>
        <span className="h-1 w-6 rounded-full bg-[#d9e3df]" />
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-[3px]">
        {cells.map((d) => {
          const isTest = marked.has(d);
          return (
            <motion.span
              key={d}
              className="grid aspect-square place-items-center rounded-[3px] text-[5px] font-bold"
              style={{ background: '#f1f5f3', color: '#81908d' }}
              animate={
                isTest
                  ? {
                      background: [
                        '#f1f5f3',
                        d === 18 ? LIME : TEAL,
                        d === 18 ? LIME : TEAL,
                        '#f1f5f3',
                      ],
                      color: [
                        '#81908d',
                        d === 18 ? INK : '#ffffff',
                        d === 18 ? INK : '#ffffff',
                        '#81908d',
                      ],
                    }
                  : undefined
              }
              transition={{ ...LOOP, delay: 0.2 + (d / 7) * 0.25, times: [0, 0.2, 0.8, 1] }}
            >
              {d}
            </motion.span>
          );
        })}
      </div>
    </div>
  );
}
