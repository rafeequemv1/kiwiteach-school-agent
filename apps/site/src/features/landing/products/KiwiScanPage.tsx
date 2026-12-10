import {
  BarChart3,
  Camera,
  Cloud,
  FileText,
  Flag,
  KeyRound,
  Layers3,
  Sigma,
  WifiOff,
} from 'lucide-react';
import type React from 'react';
import { KiwiScanHeroVisual } from './KiwiScanHeroVisual';
import { KiwiScanLogoMark, KiwiTableLogoMark, KiwiTeachTileMark } from './ProductLogoMarks';
import {
  FeatureGrid,
  ProductHero,
  type ProductPageAuthProps,
  Reveal,
  SectionHeading,
  StatStrip,
  StepsRow,
} from './ProductPageParts';
import {
  ComparisonTable,
  FaqSection,
  ProductCtaBand,
  RelatedProducts,
} from './ProductPageSections';
import {
  KIWISCAN_ACCENT,
  KIWISCAN_COMPARISON,
  KIWISCAN_FAQS,
  KIWISCAN_STATS,
  KIWISCAN_STEPS,
  type ProductFeature,
} from './productContent';

/* ------------------------------------------------------------------ */

const FEATURES: readonly ProductFeature[] = [
  {
    icon: Camera,
    title: 'Phone-camera OMR scanning',
    description:
      'Point the camera at a filled sheet. KiwiScan finds the corner markers, corrects tilt and perspective, normalises lighting, and reads every bubble — no scanner hardware.',
  },
  {
    icon: WifiOff,
    title: 'Fully offline, on-device',
    description:
      'The OpenCV pipeline runs on the phone. Grade in the exam hall or on the bus with zero internet; nothing leaves the device unless you choose to sync.',
  },
  {
    icon: Layers3,
    title: 'Batch mode for class sets',
    description:
      'Keep the camera open and auto-capture sheet after sheet. A set of 40–60 sheets is done in minutes, each matched to a student by the roll-number block.',
  },
  {
    icon: KeyRound,
    title: 'Answer keys and marking schemes',
    description:
      'Per exam: marks for correct, negative marks for wrong, zero for blank. Enter the key by tapping bubbles or bring it from a KiwiTeach paper.',
  },
  {
    icon: FileText,
    title: 'Print-ready OMR sheet PDFs',
    description:
      'Generate an A4 sheet that exactly matches the paper — question count, options, roll-number block, and markers. Print or photocopy freely.',
  },
  {
    icon: Flag,
    title: 'Flags instead of guesses',
    description:
      'Double marks, faint fills, and blanks are highlighted with the detected answers overlaid on the sheet so you can decide in one tap.',
  },
  {
    icon: Sigma,
    title: 'Sections and subject totals',
    description:
      'Group questions into Physics, Chemistry, Biology or any sections you like, and see section-wise scores alongside the total.',
  },
  {
    icon: BarChart3,
    title: 'Results, ranks, and item analysis',
    description:
      'A results table per exam with score and rank, plus per-question statistics that show which items the whole class got wrong.',
  },
  {
    icon: Cloud,
    title: 'Export and sync',
    description:
      'CSV/Excel export for records, quick sharing of summaries, and optional sync with your KiwiTeach account so keys and scores stay together.',
  },
];

const KiwiScanPage: React.FC<ProductPageAuthProps> = ({
  isLoggedIn,
  onSignUpClick,
  onLoginClick,
  onDashboardClick,
  onNavigate,
}) => {
  const primary = isLoggedIn ? onDashboardClick : onSignUpClick;
  const primaryLabel = isLoggedIn ? 'Open dashboard' : 'Get KiwiScan';

  return (
    <article className="w-full bg-white">
      <ProductHero
        breadcrumbs={[
          { label: 'Home', tab: 'home' },
          { label: 'OMR scanner' },
          { label: 'KiwiScan' },
        ]}
        logo={<KiwiScanLogoMark className="h-9 w-9" />}
        eyebrow="KiwiScan · OMR scanner app"
        title="Grade a whole class of OMR sheets"
        highlight="with your phone, offline, in minutes."
        description="KiwiScan turns any Android phone into an OMR answer-sheet scanner. Create the exam and answer key, print the matching bubble sheet, and scan filled sheets one after another — each is read and graded on the device in about a second, with flags for anything ambiguous."
        pills={['No OMR machine', 'Works offline', 'Negative marking', 'CSV / Excel export']}
        primaryLabel={primaryLabel}
        onPrimary={primary}
        secondaryLabel={isLoggedIn ? undefined : 'Sign in'}
        onSecondary={onLoginClick}
        footnote="Android first · iOS and Windows builds from the same Flutter codebase · Made for NEET-style and school MCQ tests in India."
        visual={<KiwiScanHeroVisual />}
        accent={KIWISCAN_ACCENT}
        onNavigate={onNavigate}
      />

      {/* Definition + stats */}
      <section className="px-4 py-14 md:px-6 md:py-20" aria-labelledby="kiwiscan-what">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
            <SectionHeading
              eyebrow="What it is"
              id="kiwiscan-what"
              title="An OMR scanner that lives in your pocket"
              description="Optical mark recognition (OMR) reads the filled bubbles on an answer sheet and compares them with the key. KiwiScan does this with the phone camera and on-device computer vision instead of a dedicated machine — so any teacher can print sheets on a normal printer, run the test, and have ranked results before the next period."
            />
            <Reveal>
              <StatStrip stats={KIWISCAN_STATS} />
            </Reveal>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        className="border-y border-zinc-200/80 bg-zinc-50/60 px-4 py-14 md:px-6 md:py-20"
        aria-labelledby="kiwiscan-how"
      >
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="How it works"
            id="kiwiscan-how"
            title="Create, print, scan, review"
            description="Four steps from a blank exam to a results sheet. Most of it is done before students even sit down."
          />
          <StepsRow steps={KIWISCAN_STEPS} accent={KIWISCAN_ACCENT} />
        </div>
      </section>

      {/* Features */}
      <section className="px-4 py-14 md:px-6 md:py-20" aria-labelledby="kiwiscan-features">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Features"
            id="kiwiscan-features"
            title="Everything an OMR machine does, minus the machine"
            description="Designed around how tests actually run in Indian schools and coaching centres: photocopied sheets, uneven lighting, and a teacher with ten minutes between periods."
          />
          <FeatureGrid features={FEATURES} accent={KIWISCAN_ACCENT} />
        </div>
      </section>

      {/* Accuracy / trust */}
      <section
        className="border-y border-zinc-200/80 bg-zinc-50/60 px-4 py-14 md:px-6 md:py-20"
        aria-labelledby="kiwiscan-accuracy"
      >
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Accuracy you can see"
              id="kiwiscan-accuracy"
              title="Every detected mark is shown on the sheet before you accept it"
              description="Camera OMR fails when it guesses silently. KiwiScan never does: the read bubbles are overlaid on the photo, ambiguous rows are flagged, and you decide. That is how the app stays trustworthy on photocopied sheets and in badly lit halls."
            />
            <ul className="mt-8 space-y-3 text-sm text-zinc-700">
              {[
                'Corner markers and perspective correction handle tilted, hand-held shots.',
                'Adaptive thresholding copes with shadows, faint pencils, and photocopier grey.',
                'Double marks and blanks are flagged, never auto-resolved.',
                'Roll-number block matches each sheet to the right student.',
                'Re-scan any sheet; the newer read replaces the old one.',
              ].map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: KIWISCAN_ACCENT }}
                    aria-hidden
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <Reveal>
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_18px_40px_rgba(20,32,70,0.08)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Marking scheme · example
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[
                  { k: 'Correct', v: '+4', c: '#16a34a' },
                  { k: 'Wrong', v: '−1', c: '#dc2626' },
                  { k: 'Blank / flagged', v: '0', c: '#71717a' },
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
              <div className="mt-5 rounded-2xl bg-zinc-50 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-700">
                  <span>Sections</span>
                  <span className="text-zinc-500">180 Q · NEET pattern</span>
                </div>
                <ul className="mt-3 space-y-2 text-xs text-zinc-600">
                  {[
                    ['Physics', 'Q1–45', '148 / 180'],
                    ['Chemistry', 'Q46–90', '132 / 180'],
                    ['Biology', 'Q91–180', '301 / 360'],
                  ].map(([name, range, sc]) => (
                    <li key={name} className="flex items-center justify-between">
                      <span className="font-medium text-zinc-800">{name}</span>
                      <span>{range}</span>
                      <span className="font-semibold text-zinc-900">{sc}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                Schemes are per exam, so a +1/0 class quiz and a +4/−1 NEET mock can live side by
                side.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Comparison */}
      <section className="px-4 py-14 md:px-6 md:py-20" aria-labelledby="kiwiscan-compare">
        <div className="mx-auto max-w-5xl">
          <SectionHeading
            eyebrow="Before / after"
            id="kiwiscan-compare"
            title="Manual checking or an OMR machine vs KiwiScan"
          />
          <ComparisonTable
            caption="Manual OMR checking compared with the KiwiScan app"
            leftTitle="Manual / OMR machine"
            rightTitle="KiwiScan"
            rows={KIWISCAN_COMPARISON}
            accent={KIWISCAN_ACCENT}
          />
        </div>
      </section>

      {/* Use cases */}
      <section
        className="border-y border-zinc-200/80 bg-zinc-50/60 px-4 py-14 md:px-6 md:py-20"
        aria-labelledby="kiwiscan-who"
      >
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Who uses it"
            id="kiwiscan-who"
            title="From a Friday class quiz to a 180-question NEET mock"
          />
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                title: 'Subject teachers',
                body: 'Print a 20-question sheet, run the quiz, scan the pile during the break, and hand back scores the same day.',
              },
              {
                title: 'Coaching centres',
                body: 'Weekly NEET/JEE mocks with +4/−1 marking, section totals, and ranks — without a scanning queue at the front desk.',
              },
              {
                title: 'Schools & exam cells',
                body: 'Unit tests across sections graded by the invigilators themselves, exported to Excel for the office in one file.',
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
        <FaqSection faqs={KIWISCAN_FAQS} id="kiwiscan-faq" title="KiwiScan questions, answered" />
      </section>

      {/* CTA + related */}
      <section className="px-4 pb-16 md:px-6 md:pb-24">
        <div className="mx-auto max-w-7xl space-y-16">
          <ProductCtaBand
            title="Your next test, graded before the bell"
            description="Create a free KiwiTeach account, generate a paper in Test Studio, and grade it with KiwiScan. Or ask us for the Android build and start with a sheet you already have."
            primaryLabel={primaryLabel}
            onPrimary={primary}
            secondaryLabel="Contact the KiwiTeach team"
            onSecondary={() => onNavigate?.('contact')}
            note="Available to teachers and institutes across India · English · Support by phone and email"
          />
          <RelatedProducts
            onNavigate={onNavigate}
            items={[
              {
                tab: 'test-prep',
                name: 'NEET Test Prep',
                description:
                  'Generate the paper KiwiScan grades: chapter-wise NEET-style sets with your difficulty mix, print-ready with keys.',
                logo: <KiwiTeachTileMark />,
              },
              {
                tab: 'kiwitable',
                name: 'KiwiTable',
                description:
                  'School timetable and fair daily substitution management, with a schedule in every teacher’s pocket.',
                logo: <KiwiTableLogoMark />,
              },
              {
                tab: 'features',
                name: 'KiwiTeach platform',
                description:
                  'Lesson planning, online exams, student practice, and School Agent AI for schools and coaching centres.',
                logo: <KiwiTeachTileMark />,
              },
            ]}
          />
        </div>
      </section>
    </article>
  );
};

export default KiwiScanPage;
