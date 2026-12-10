import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  FileText,
  GitFork,
  Layers3,
  ListChecks,
  Presentation,
} from 'lucide-react';
import { motion } from 'motion/react';
import type React from 'react';
import { LandingCtaButton } from './LandingCtaButton';

const INK = '#063F40';
const TEAL = '#007A73';
const LIME = '#C4EB68';
const MINT = '#DFF3E5';

const LOOP = {
  duration: 3.2,
  repeat: Infinity,
  repeatDelay: 0.9,
  ease: [0.22, 1, 0.36, 1] as const,
};

/* ------------------------------------------------------------------ */
/* Mini previews — one per skill, each a small looping illustration.   */
/* ------------------------------------------------------------------ */

function PresentationPreview() {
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

function MindmapPreview() {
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

function McqPreview() {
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

function DescriptivePreview() {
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

function LessonPlanPreview() {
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

function FlashcardsPreview() {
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

function CalendarPreview() {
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

/* ------------------------------------------------------------------ */

type Skill = {
  id: string;
  mention: string;
  label: string;
  body: string;
  icon: React.ComponentType<{ className?: string }>;
  Preview: React.ComponentType;
};

const SKILLS: readonly Skill[] = [
  {
    id: 'presentation',
    mention: '@presentation',
    label: 'Presentation Maker',
    body: 'Lesson slide decks with a contents slide, flowcharts, tables and chapter figures. Edit, then export.',
    icon: Presentation,
    Preview: PresentationPreview,
  },
  {
    id: 'mindmap',
    mention: '@mindmap',
    label: 'Mindmap',
    body: 'An expandable chapter map — concepts, sub-topics and links — ready to project or print.',
    icon: GitFork,
    Preview: MindmapPreview,
  },
  {
    id: 'mcq',
    mention: '@mcq',
    label: 'MCQ Paper',
    body: 'NEET-style or school MCQ papers built from your question bank, with answer keys.',
    icon: ListChecks,
    Preview: McqPreview,
  },
  {
    id: 'descriptive',
    mention: '@descriptive',
    label: 'Descriptive Paper',
    body: 'Short and long answer papers with marks, sections and board-style formatting.',
    icon: FileText,
    Preview: DescriptivePreview,
  },
  {
    id: 'lessonplan',
    mention: '@lessonplan',
    label: 'Lesson Plan',
    body: 'A printable, timed plan — objectives, activities, checks for understanding.',
    icon: BookOpenText,
    Preview: LessonPlanPreview,
  },
  {
    id: 'flashcards',
    mention: '@flashcards',
    label: 'Flash Cards',
    body: 'Swipable revision cards for any chapter — question on the front, answer on the back.',
    icon: Layers3,
    Preview: FlashcardsPreview,
  },
  {
    id: 'calendar',
    mention: '@calendar',
    label: 'Calendar',
    body: 'Schedule and move tests on the class calendar without leaving the chat.',
    icon: CalendarDays,
    Preview: CalendarPreview,
  },
];

type LandingSkillsSectionProps = {
  onPrimaryCta: () => void;
};

export function LandingSkillsSection({ onPrimaryCta }: LandingSkillsSectionProps) {
  return (
    <section
      id="skills"
      className="scroll-mt-24 px-4 py-20 sm:px-6 md:py-28"
      style={{ background: '#EEF4F1' }}
    >
      <div className="mx-auto max-w-[1240px]">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[760px]">
            <div
              className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
              style={{ color: TEAL }}
            >
              Skills
            </div>
            <h2
              className="mt-3.5 text-[clamp(2.4rem,6vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.065em]"
              style={{ color: INK }}
            >
              Type <span style={{ color: TEAL }}>@skill</span>.
              <br />
              Get the artefact.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#687875]">
              Every skill is a small specialist inside the KiwiTeach agent. Mention one in the
              prompt and it returns a finished, editable output built on your class context — not a
              wall of text.
            </p>
          </div>
          <div className="shrink-0">
            <LandingCtaButton onClick={onPrimaryCta} style={{ backgroundColor: INK }}>
              Try a skill
              <ArrowRight className="size-4" aria-hidden />
            </LandingCtaButton>
          </div>
        </div>

        <ul className="mt-12 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {SKILLS.map((skill, i) => {
            const Icon = skill.icon;
            const Preview = skill.Preview;
            return (
              <motion.li
                key={skill.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: (i % 4) * 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="group flex flex-col rounded-[20px] border border-[#d8e2df] bg-white p-4 shadow-[0_6px_24px_rgba(6,63,64,0.05)] transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)] hover:-translate-y-1 hover:shadow-[0_20px_45px_rgba(6,63,64,0.11)]"
              >
                <div
                  className="relative h-[126px] overflow-hidden rounded-[14px] px-3 pb-3 pt-8"
                  style={{ background: '#F3F8F5' }}
                >
                  <Preview />
                  <code
                    className="absolute right-2 top-2 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-bold shadow-xs"
                    style={{ background: MINT, color: TEAL }}
                  >
                    {skill.mention}
                  </code>
                </div>
                <div className="mt-3.5 flex items-center gap-2">
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-white"
                    style={{ background: INK }}
                  >
                    <Icon className="size-3.5" aria-hidden />
                  </span>
                  <h3
                    className="text-[15px] font-extrabold tracking-[-0.02em]"
                    style={{ color: INK }}
                  >
                    {skill.label}
                  </h3>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[#687674]">{skill.body}</p>
              </motion.li>
            );
          })}
          <li className="flex flex-col justify-between rounded-[20px] border border-dashed border-[#b9cbc5] p-4 text-[13px] leading-relaxed text-[#5f706d]">
            <div>
              <span
                className="text-[11px] font-extrabold uppercase tracking-[0.12em]"
                style={{ color: TEAL }}
              >
                Installable
              </span>
              <p className="mt-2">
                Skills are installed per school. Turn on what your teachers need; new skills arrive
                without a new app.
              </p>
            </div>
            <span
              className="mt-3 inline-flex items-center gap-1 font-semibold"
              style={{ color: INK }}
            >
              More skills coming
              <span className="block size-1.5 rounded-full" style={{ background: LIME }} />
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
}
