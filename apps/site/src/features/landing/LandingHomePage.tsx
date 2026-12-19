import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { LandingCtaButton } from './LandingCtaButton';
import { LandingHomeDemoModal } from './LandingHomeDemoModal';
import { LandingHomeExamPrep } from './LandingHomeExamPrep';
import {
  LandingHomeClosingSection,
  LandingHomeIntelligenceSection,
  LandingHomeOrbitSection,
} from './LandingHomeSections';
import { LandingHeroPhotoStack, LandingSceneCarousel } from './LandingSceneCarousel';
import { LandingSkillsSection } from './LandingSkillsSection';
import {
  DEMO_CARDS,
  HERO_SCENES,
  INK,
  LIME,
  NAVY,
  PAPER,
  PreviewSketch,
  scrollToId,
  TEAL,
} from './landingHomeContent';
import { LANDING_HOME_COMMAND_CAROUSEL, LANDING_HOME_HERO_SLIDES } from './theme';

/** The app preview under the hero loads in its own chunk; its frame keeps the space meanwhile. */
const HeroEditor = lazy(() => import('./hero-editor/HeroEditor'));

function HeroEditorFrame() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-[22px] border border-zinc-300/80 bg-white shadow-[0_22px_70px_rgba(6,63,64,0.13)]"
    >
      <div className="h-10 border-zinc-200 border-b bg-zinc-50" />
      <div className="h-[716px] bg-zinc-100 md:h-[540px] lg:h-[620px]" />
    </div>
  );
}

type LandingHomePageProps = {
  onPrimaryCta: () => void;
};

export function LandingHomePage({ onPrimaryCta }: LandingHomePageProps) {
  const [openDemo, setOpenDemo] = useState<(typeof DEMO_CARDS)[number] | null>(null);
  const [demoReady, setDemoReady] = useState(false);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [commandSlideIdx, setCommandSlideIdx] = useState(0);

  useEffect(() => {
    if (!openDemo) {
      setDemoReady(false);
      return;
    }
    setDemoReady(false);
    const id = window.setTimeout(() => setDemoReady(true), 650);
    return () => window.clearTimeout(id);
  }, [openDemo]);

  useEffect(() => {
    if (!openDemo) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDemo(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [openDemo]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setHeroSlideIdx((i) => (i + 1) % LANDING_HOME_HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCommandSlideIdx((i) => (i + 1) % LANDING_HOME_COMMAND_CAROUSEL.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <motion.div
      key="home"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="w-full"
      style={{ background: PAPER, color: '#102423' }}
    >
      <section className="relative overflow-hidden px-4 pb-16 pt-28 sm:px-6 md:pb-20 md:pt-32">
        <div
          className="pointer-events-none absolute -right-64 -top-28 h-[520px] w-[720px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(196,235,104,0.38), transparent 64%)' }}
          aria-hidden
        />
        <div className="relative mx-auto max-w-[1240px]">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#cfded9] bg-white/70 px-3 py-2 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[#007A73]">
                <span className="block size-1.5 rounded-full bg-[#C4EB68]" />
                Education intelligence
              </div>
              <h1
                className="mt-7 max-w-[900px] text-[clamp(2.75rem,8vw,6.5rem)] font-bold leading-[0.9] tracking-[-0.075em]"
                style={{ color: INK }}
              >
                Education,
                <br />
                <span style={{ color: TEAL }}>with context.</span>
              </h1>
              <p className="mt-7 max-w-[680px] text-lg leading-relaxed text-[#596966] md:text-xl">
                KiwiTeach understands the exam, syllabus, class and students you&apos;re working
                with — then turns that context into useful action.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <LandingCtaButton
                  onClick={() => scrollToId('demos')}
                  style={{ backgroundColor: INK }}
                >
                  See it in action
                  <ArrowRight className="size-4" aria-hidden />
                </LandingCtaButton>
                <button
                  type="button"
                  onClick={() => scrollToId('command-centre')}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-[#cbd9d5] bg-white px-8 text-base font-semibold text-[#063F40] transition-shadow hover:shadow-xs"
                >
                  Explore the intelligence
                </button>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
              <LandingSceneCarousel
                slides={HERO_SCENES}
                active={heroSlideIdx}
                onChange={setHeroSlideIdx}
                ariaLabel="KiwiTeach in classrooms and at home"
                className="overflow-hidden rounded-[28px] border border-[#d8e2df] bg-white p-2 shadow-[0_22px_70px_rgba(6,63,64,0.13)]"
                minHeightClass="min-h-[300px] rounded-[22px] md:min-h-[420px]"
                imageClassName="rounded-[22px] object-cover"
              >
                <LandingHeroPhotoStack />
              </LandingSceneCarousel>
            </div>
          </div>

          <div className="mt-16 md:mt-20">
            <Suspense fallback={<HeroEditorFrame />}>
              <HeroEditor />
            </Suspense>
          </div>
        </div>
      </section>

      <LandingHomeExamPrep />

      <section
        id="command-centre"
        className="scroll-mt-24 px-4 py-20 text-white sm:px-6 md:py-28"
        style={{ background: NAVY }}
      >
        <div className="mx-auto max-w-[1240px]">
          <div className="mx-auto max-w-[760px] text-center">
            <div
              className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
              style={{ color: LIME }}
            >
              School command centre
            </div>
            <h2 className="mt-3.5 text-[clamp(2.4rem,6vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.065em]">
              Your classroom.
              <br />
              One command centre.
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[#b8c8c5]">
              See how a simple idea becomes lesson-ready material — planned, shared, and assigned
              from the same school workspace.
            </p>
          </div>

          <div className="mx-auto mt-14 max-w-4xl">
            <LandingSceneCarousel
              slides={LANDING_HOME_COMMAND_CAROUSEL}
              active={commandSlideIdx}
              onChange={setCommandSlideIdx}
              ariaLabel="School command centre highlights"
              className="overflow-hidden rounded-[28px] border border-white/10 bg-white/5 p-2 shadow-[0_22px_70px_rgba(0,0,0,0.28)]"
              minHeightClass="min-h-[240px] rounded-[22px] md:min-h-[420px]"
              imageClassName="rounded-[22px] object-cover"
              showDots={false}
            />
            <div className="mx-auto mt-5 min-h-17 max-w-2xl md:min-h-18">
              <AnimatePresence initial={false} mode="wait">
                <motion.p
                  key={commandSlideIdx}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="text-center text-sm leading-relaxed text-white/88 md:text-base"
                >
                  <span className="font-semibold text-white">
                    {LANDING_HOME_COMMAND_CAROUSEL[commandSlideIdx].captionLead}
                  </span>
                  <span className="text-[#b8c8c5]">
                    {LANDING_HOME_COMMAND_CAROUSEL[commandSlideIdx].captionRest}
                  </span>
                </motion.p>
              </AnimatePresence>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {LANDING_HOME_COMMAND_CAROUSEL.map((slide, i) => (
                <button
                  key={slide.src}
                  type="button"
                  aria-label={slide.captionLead}
                  aria-current={i === commandSlideIdx ? 'true' : undefined}
                  onClick={() => setCommandSlideIdx(i)}
                  className={`overflow-hidden rounded-2xl border p-1 transition ${
                    i === commandSlideIdx
                      ? 'border-[#C4EB68] shadow-[0_0_0_1px_#C4EB68]'
                      : 'border-white/10 opacity-80 hover:opacity-100'
                  }`}
                >
                  <img
                    src={slide.src}
                    alt=""
                    className="aspect-4/3 w-full rounded-[14px] object-cover"
                    width={320}
                    height={240}
                    loading="lazy"
                    decoding="async"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="demos" className="scroll-mt-24 px-4 py-20 sm:px-6 md:py-28">
        <div className="mx-auto max-w-[1240px]">
          <div className="max-w-[760px]">
            <div
              className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
              style={{ color: TEAL }}
            >
              Live product experiences
            </div>
            <h2
              className="mt-3.5 text-[clamp(2.4rem,6vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.065em]"
              style={{ color: INK }}
            >
              Don&apos;t read about it.
              <br />
              Ask it.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#687875]">
              Each card opens into a small KiwiTeach experience. The interface is the explanation.
            </p>
          </div>

          <div className="mt-14 grid gap-4 md:grid-cols-2">
            {DEMO_CARDS.map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => setOpenDemo(card)}
                className="relative min-h-[310px] overflow-hidden rounded-3xl border border-[#dbe4e1] bg-white p-6 text-left shadow-[0_8px_30px_rgba(6,63,64,0.06)] transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)] hover:-translate-y-1.5 hover:shadow-[0_25px_60px_rgba(6,63,64,0.13)]"
              >
                <span className="text-[11px] tracking-[0.12em] text-[#81908d]">{card.num}</span>
                <h3 className="mt-12 max-w-88 text-[1.65rem] font-bold leading-tight tracking-[-0.04em] text-[#063F40] sm:text-[1.75rem]">
                  {card.title}
                </h3>
                <p className="mt-2.5 max-w-[420px] leading-relaxed text-[#687674]">{card.body}</p>
                <PreviewSketch lines={card.lines} />
                <span className="absolute bottom-5 right-5 grid size-[38px] place-items-center rounded-full border border-[#d8e2df] text-[#063F40]">
                  <ArrowUpRight className="size-4" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <LandingSkillsSection onPrimaryCta={onPrimaryCta} />

      <LandingHomeOrbitSection />

      <LandingHomeIntelligenceSection />

      <LandingHomeClosingSection onPrimaryCta={onPrimaryCta} />

      <LandingHomeDemoModal openDemo={openDemo} setOpenDemo={setOpenDemo} demoReady={demoReady} />
    </motion.div>
  );
}
