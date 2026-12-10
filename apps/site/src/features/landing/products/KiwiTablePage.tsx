import {
  CalendarCheck2,
  CalendarX2,
  FileSpreadsheet,
  Grid3x3,
  Layers,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  UserCheck,
  Users,
  Wand2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { landingTheme } from '../theme/landingTheme';
import {
  ComparisonTable,
  FaqSection,
  FeatureGrid,
  KiwiScanLogoMark,
  KiwiTableLogoMark,
  KiwiTeachTileMark,
  ProductCtaBand,
  ProductHero,
  type ProductPageAuthProps,
  RelatedProducts,
  Reveal,
  SectionHeading,
  StatStrip,
  StepsRow,
} from './ProductPageParts';
import {
  KIWITABLE_ACCENT,
  KIWITABLE_COMPARISON,
  KIWITABLE_FAQS,
  KIWITABLE_STATS,
  KIWITABLE_STEPS,
  type ProductFeature,
} from './productContent';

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

function KiwiTableHeroVisual() {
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

/* ------------------------------------------------------------------ */

const FEATURES: readonly ProductFeature[] = [
  {
    icon: Wand2,
    title: 'One-run timetable generation',
    description:
      'Anti-conflict placement, balanced looping across the week, and staff optimisation. Periods left to place are shown live so no allotment is silently dropped.',
  },
  {
    icon: UserCheck,
    title: 'Fair, automatic substitution',
    description:
      'Absent today? KiwiTable lists free teachers for every affected period and ranks them by lost periods minus covers, monthly load, and consecutive-period limits. Apply in one tap.',
  },
  {
    icon: Smartphone,
    title: 'A schedule in every teacher’s pocket',
    description:
      'Teachers sign in with a short code and see “My schedule” for today and the week, including substitutions assigned to them — no notice-board hunting.',
  },
  {
    icon: Layers,
    title: 'Allotments that add up',
    description:
      'Choose which subjects each class needs, set periods per week, assign teachers, and mark class teachers. Copy subject sets across sections of the same standard.',
  },
  {
    icon: ShieldCheck,
    title: 'Engagement blocks and exclusions',
    description:
      'Block teachers for meetings, exam duty, or admin work by period, or keep a teacher out of substitution entirely. Blocked staff are never proposed.',
  },
  {
    icon: Grid3x3,
    title: 'Class-wise and teacher-wise editing',
    description:
      'Adjust any slot from the class grid or the teacher grid. Clash checks run as you edit, so a fix in one place never breaks another.',
  },
  {
    icon: Upload,
    title: 'CSV staff import & teacher codes',
    description:
      'Upload names, phones, and codes in one CSV. Unique teacher codes are generated automatically for anyone without one.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Excel, CSV, and print exports',
    description:
      'Class and teacher grids as Excel-style sheets, a flat CSV with period timings, and a substitution register for any day or month.',
  },
  {
    icon: Sparkles,
    title: 'Ask the assistant',
    description:
      'A built-in assistant answers questions about the timetable and helps with routine edits in plain English, so the office does not need a spreadsheet expert.',
  },
];

const KiwiTablePage: React.FC<ProductPageAuthProps> = ({
  isLoggedIn,
  onSignUpClick,
  onDashboardClick,
  onNavigate,
}) => {
  const primary = isLoggedIn ? onDashboardClick : onSignUpClick;
  const primaryLabel = isLoggedIn ? 'Open dashboard' : 'Set up your school';

  return (
    <article className="w-full bg-white">
      <ProductHero
        breadcrumbs={[
          { label: 'Home', tab: 'home' },
          { label: 'School timetable' },
          { label: 'KiwiTable' },
        ]}
        logo={<KiwiTableLogoMark className="h-9 w-9" />}
        eyebrow="KiwiTable · School timetable & substitution"
        title="The easy way to run your school’s"
        highlight="timetable, substitutions, and staff — end to end."
        description="Set up classes, subjects, and teachers once. KiwiTable generates a clash-free timetable, handles every morning’s substitutions fairly, and puts each teacher’s schedule on their phone. Built for principals, timetable in-charges, and school offices in India."
        pills={[
          'Clash-free generation',
          'Fair daily substitution',
          'Teacher app view',
          'Excel & print exports',
        ]}
        primaryLabel={primaryLabel}
        onPrimary={primary}
        secondaryLabel={isLoggedIn ? undefined : 'Talk to us'}
        onSecondary={() => onNavigate?.('contact')}
        footnote="Works for primary, high school, and higher secondary sections in the same school."
        visual={<KiwiTableHeroVisual />}
        accent={KIWITABLE_ACCENT}
        onNavigate={onNavigate}
      />

      {/* Definition + stats (GEO-friendly answer block) */}
      <section className="px-4 py-14 md:px-6 md:py-20" aria-labelledby="kiwitable-what">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
            <SectionHeading
              eyebrow="What it is"
              id="kiwitable-what"
              title="School timetable management without the whiteboard week"
              description="KiwiTable is a school timetable and substitution app. It replaces the spreadsheet-and-whiteboard routine with a single place to allot subjects, generate the timetable, manage daily absences, and share schedules with staff — so the office spends minutes, not days, and teachers always know where to be."
            />
            <Reveal>
              <StatStrip stats={KIWITABLE_STATS} />
            </Reveal>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        className="border-y border-zinc-200/80 bg-zinc-50/60 px-4 py-14 md:px-6 md:py-20"
        aria-labelledby="kiwitable-how"
      >
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="How it works"
            id="kiwitable-how"
            title="From staff list to Monday morning in four steps"
            description="Setup happens once a year; substitution takes a minute a day."
          />
          <StepsRow steps={KIWITABLE_STEPS} accent={KIWITABLE_ACCENT} />
        </div>
      </section>

      {/* Features */}
      <section className="px-4 py-14 md:px-6 md:py-20" aria-labelledby="kiwitable-features">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Features"
            id="kiwitable-features"
            title="Everything the timetable in-charge does — in one app"
            description="Every feature below exists because a school office asked for it during a real academic year."
          />
          <FeatureGrid features={FEATURES} accent={KIWITABLE_ACCENT} />
        </div>
      </section>

      {/* Substitution deep-dive */}
      <section
        className="border-y border-zinc-200/80 bg-zinc-50/60 px-4 py-14 md:px-6 md:py-20"
        aria-labelledby="kiwitable-substitution"
      >
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Substitution, done fairly"
              id="kiwitable-substitution"
              title="Stop asking the same three teachers to cover every time"
              description="KiwiTable’s substitution engine looks at who is genuinely free in that period, how many periods each teacher has lost or covered this month, and how many consecutive periods they already have. The result is a plan the staff room trusts."
            />
            <ul className="mt-8 space-y-3 text-sm text-zinc-700">
              {[
                'Mark leave for a day or a recurring weekday; forenoon/afternoon aware.',
                'Filter by Primary, High School, or Higher Secondary sections.',
                'Load colours (green / yellow / red) show monthly balance at a glance.',
                'Raise the consecutive-period limit for one day when you must.',
                'Export the substitution register as Excel/CSV for records and adjustments.',
              ].map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: KIWITABLE_ACCENT }}
                    aria-hidden
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <Reveal>
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_18px_40px_rgba(20,32,70,0.08)]">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${KIWITABLE_ACCENT}1a`, color: KIWITABLE_ACCENT }}
                >
                  <Users className="h-5 w-5" aria-hidden />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    Priority = lost periods − covers
                  </p>
                  <p className="text-xs text-zinc-500">Recomputed every month, per teacher</p>
                </div>
              </div>
              <dl className="mt-6 grid grid-cols-3 gap-3 text-center">
                {[
                  { k: 'Lost', v: '3', c: '#ef4444' },
                  { k: 'Covered', v: '1', c: '#f2c44e' },
                  { k: 'Priority', v: '+2', c: KIWITABLE_ACCENT },
                ].map((cell) => (
                  <div key={cell.k} className="rounded-2xl border border-zinc-200 p-4">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      {cell.k}
                    </dt>
                    <dd
                      className="mt-1 font-heading text-2xl font-semibold"
                      style={{ color: cell.c }}
                    >
                      {cell.v}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-xs leading-relaxed text-zinc-500">
                A teacher who lost three periods to a cancelled class and covered one is first in
                line; a teacher already at their monthly target drops to the end. Blocked or
                excluded teachers never appear.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Comparison */}
      <section className="px-4 py-14 md:px-6 md:py-20" aria-labelledby="kiwitable-compare">
        <div className="mx-auto max-w-5xl">
          <SectionHeading
            eyebrow="Before / after"
            id="kiwitable-compare"
            title="What changes when the school runs on KiwiTable"
          />
          <ComparisonTable
            caption="Manual timetable management compared with KiwiTable"
            leftTitle="Spreadsheet + whiteboard"
            rightTitle="KiwiTable"
            rows={KIWITABLE_COMPARISON}
            accent={KIWITABLE_ACCENT}
          />
        </div>
      </section>

      {/* Audience */}
      <section
        className="border-y border-zinc-200/80 bg-zinc-50/60 px-4 py-14 md:px-6 md:py-20"
        aria-labelledby="kiwitable-who"
      >
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Who it is for"
            id="kiwitable-who"
            title="Built for the people who actually run the school day"
          />
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                title: 'Principals & vice-principals',
                body: 'See the whole school at once, approve substitutions, and answer “who is free now?” without walking to the staff room.',
              },
              {
                title: 'Timetable in-charges',
                body: 'Generate, edit, and print in hours instead of the first two weeks of June. Keep allotments and staff changes in one place all year.',
              },
              {
                title: 'Teachers',
                body: 'Open your own schedule, see substitutions as they are assigned, and mark the periods you cannot be used for.',
              },
            ].map((card, i) => (
              <Reveal as="li" key={card.title} delay={i * 0.06}>
                <div className="h-full rounded-2xl border border-zinc-200 bg-white p-6">
                  <h3 className="font-heading text-lg font-semibold text-zinc-900">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">{card.body}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-14 md:px-6 md:py-20">
        <FaqSection
          faqs={KIWITABLE_FAQS}
          id="kiwitable-faq"
          title="KiwiTable questions, answered"
        />
      </section>

      {/* CTA + related */}
      <section className="px-4 pb-16 md:px-6 md:pb-24">
        <div className="mx-auto max-w-7xl space-y-16">
          <ProductCtaBand
            title="Give your school a timetable that runs itself"
            description="Set up in an afternoon with our team. Bring your staff list and class structure; leave with a generated timetable and a substitution routine your teachers will trust."
            primaryLabel={primaryLabel}
            onPrimary={primary}
            secondaryLabel="Contact the KiwiTeach team"
            onSecondary={() => onNavigate?.('contact')}
            note="Available to schools across India · English · Support by phone and email"
          />
          <RelatedProducts
            onNavigate={onNavigate}
            items={[
              {
                tab: 'kiwiscan',
                name: 'KiwiScan',
                description:
                  'OMR scanner app: print bubble sheets and grade a class set with your phone camera, offline.',
                logo: <KiwiScanLogoMark />,
              },
              {
                tab: 'features',
                name: 'KiwiTeach platform',
                description:
                  'AI lesson planning, NEET-style test generation, online exams, and student practice for schools and coaching centres.',
                logo: <KiwiTeachTileMark />,
              },
              {
                tab: 'test-prep',
                name: 'NEET Test Prep',
                description:
                  'Chapter-wise papers with your difficulty mix, delivered online or as print-ready sets.',
                logo: <KiwiTeachTileMark />,
              },
            ]}
          />
        </div>
      </section>
    </article>
  );
};

export default KiwiTablePage;
