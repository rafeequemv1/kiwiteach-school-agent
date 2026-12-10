import { ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { LandingCtaButton } from './LandingCtaButton';
import { LandingHeroWorkspace } from './LandingHeroWorkspace';
import { LandingHeroPhotoStack, LandingSceneCarousel } from './LandingSceneCarousel';
import { LandingSkillsSection } from './LandingSkillsSection';
import {
  LANDING_CONTACT_EMAIL,
  LANDING_HOME_COMMAND_CAROUSEL,
  LANDING_HOME_HERO_ALTS,
  LANDING_HOME_HERO_SLIDES,
} from './theme';

const HERO_SCENES = LANDING_HOME_HERO_SLIDES.map((src, i) => ({
  src,
  alt: LANDING_HOME_HERO_ALTS[i],
}));

const INK = '#063F40';
const TEAL = '#007A73';
const LIME = '#C4EB68';
const PAPER = '#F7F8F5';
const NAVY = '#092F32';

const DEMO_CARDS = [
  {
    key: 'paper',
    num: '01 / CREATE',
    title: 'Create exactly what your class needs.',
    body: 'From a quick classroom request to an editable, ready-to-use question paper.',
    modalTitle: 'From one request to a finished paper.',
    prompt: "Create a 10-minute NEET practice set for Batch B2. Use today's topics.",
    result: 'Question paper ready',
    lines: ['accent', 'full', 'full', 'short', 'full'] as const,
  },
  {
    key: 'insight',
    num: '02 / UNDERSTAND',
    title: 'Ask your institution anything.',
    body: 'Turn teaching and assessment data into answers a principal can act on.',
    modalTitle: 'Ask your institution anything.',
    prompt: 'Compare the performance of Division A and Division C across the last three tests.',
    result: 'Performance comparison ready',
    lines: ['full', 'accent', 'full', 'short'] as const,
  },
  {
    key: 'adapt',
    num: '03 / ADAPT',
    title: 'Make content fit the learner.',
    body: 'Use class performance and topic context to create targeted practice.',
    modalTitle: 'Make content fit the learner.',
    prompt: 'Create 5 easier questions for students below 40% in this topic.',
    result: 'Targeted practice ready',
    lines: ['short', 'full', 'accent'] as const,
  },
  {
    key: 'plan',
    num: '04 / ACT',
    title: 'Turn context into the next move.',
    body: 'Schedule, assess, revise and follow up without jumping between disconnected tools.',
    modalTitle: 'Turn context into the next move.',
    prompt: 'Schedule a revision test for topics where Batch B2 scored below 60%.',
    result: 'Revision plan ready',
    lines: ['full', 'accent', 'short'] as const,
  },
] as const;

const ORBIT_NODES = [
  { label: 'NEET', className: 'left-[calc(50%-1.6rem)] top-4' },
  { label: 'IIT JEE', className: 'right-2 top-[28%] sm:right-4' },
  { label: 'IISER', className: 'right-12 bottom-8 sm:right-16' },
  { label: 'KEAM', className: 'left-8 bottom-10 sm:left-12' },
  { label: 'CBSE', className: 'left-2 top-[30%] sm:left-4' },
  { label: 'School-specific', className: 'bottom-2 left-[calc(50%-4.4rem)]' },
] as const;

const CONTEXTS = [
  {
    title: 'Competitive exams',
    body: 'Exam style, difficulty, distribution and question conventions.',
  },
  {
    title: 'Board examinations',
    body: 'Descriptive formats, chapter coverage and board-specific expectations.',
  },
  {
    title: 'State syllabuses',
    body: 'Local curriculum and institution-specific teaching context.',
  },
  {
    title: 'Your own context',
    body: 'Classes, batches, students, assessments and what has actually been taught.',
  },
] as const;

const LAYERS = [
  {
    step: '01 / CONTEXT',
    title: 'What it knows.',
    body: 'Exam · syllabus · class · batch · student · teaching history · assessments.',
    tone: 'white' as const,
  },
  {
    step: '02 / INTELLIGENCE',
    title: 'What it understands.',
    body: 'Coverage · difficulty · performance · patterns · relationships · priorities.',
    tone: 'mint' as const,
  },
  {
    step: '03 / ACTION',
    title: 'What it can do.',
    body: 'Questions · tests · lessons · reports · insights · plans · assignments.',
    tone: 'ink' as const,
  },
] as const;

function PreviewSketch({ lines }: { lines: readonly string[] }) {
  return (
    <div className="pointer-events-none absolute -bottom-8 -right-5 hidden h-[125px] w-[210px] rotate-[-4deg] rounded-[15px] border border-[#d6e4de] bg-[#f3f8f5] p-3.5 shadow-[0_20px_35px_rgba(0,0,0,0.08)] sm:block">
      <div className="mb-3 h-2 w-16 rounded-full bg-[#063F40]/80" />
      {lines.map((line, i) => (
        <div
          key={`${line}-${i}`}
          className={`mb-2 h-1.5 rounded-full ${
            line === 'accent'
              ? 'w-24 bg-[#C4EB68]'
              : line === 'short'
                ? 'w-16 bg-[#c9d6d2]'
                : 'w-full bg-[#d5e0dc]'
          }`}
        />
      ))}
    </div>
  );
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
            <LandingHeroWorkspace />
          </div>
        </div>
      </section>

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

      <section
        id="context"
        className="scroll-mt-24 px-4 py-20 text-white sm:px-6 md:py-28"
        style={{ background: NAVY }}
      >
        <div className="mx-auto max-w-[1240px]">
          <div className="max-w-[760px]">
            <div
              className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
              style={{ color: LIME }}
            >
              An expanding academic universe
            </div>
            <h2 className="mt-3.5 text-[clamp(2.4rem,6vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.065em]">
              One intelligence.
              <br />
              Many contexts.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#b8c8c5]">
              NEET is one context. IIT JEE, IISER, KEAM, CBSE, state syllabuses, school-specific
              curricula and new academic contexts can all become part of the system.
            </p>
          </div>

          <div className="mt-16 grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="relative mx-auto grid h-[430px] w-full max-w-[520px] place-items-center sm:h-[520px]">
              <div className="absolute size-[310px] rounded-full border border-[#cfe0da]/30" />
              <div className="absolute size-[480px] rounded-full border border-[#cfe0da]/20 max-sm:size-[360px]" />
              <div
                className="relative z-1 grid size-[150px] place-items-center rounded-full text-center text-[15px] font-extrabold leading-tight text-white shadow-[0_25px_70px_rgba(6,63,64,0.35)]"
                style={{ background: INK }}
              >
                KiwiTeach
                <span className="mt-1 block text-[11px] font-medium opacity-80">intelligence</span>
              </div>
              {ORBIT_NODES.map((node, i) => (
                <span
                  key={node.label}
                  className={`absolute rounded-full border border-[#d7e3df] bg-white px-3.5 py-2.5 text-xs font-bold text-[#063F40] shadow-[0_10px_25px_rgba(6,63,64,0.08)] animate-[kt-orbit-float_5s_ease-in-out_infinite] ${node.className}`}
                  style={{ animationDelay: `${i * 0.7}s` }}
                >
                  {node.label}
                </span>
              ))}
            </div>

            <div>
              {CONTEXTS.map((item) => (
                <div
                  key={item.title}
                  className="flex flex-col justify-between gap-3 border-t border-[#dce6e2]/25 py-5 sm:flex-row sm:items-start sm:gap-8"
                >
                  <strong className="text-white">{item.title}</strong>
                  <span className="max-w-[360px] text-sm leading-relaxed text-[#b8c8c5]">
                    {item.body}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="intelligence" className="scroll-mt-24 px-4 py-20 sm:px-6 md:py-28">
        <div className="mx-auto max-w-[1240px]">
          <div className="max-w-[760px]">
            <div
              className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
              style={{ color: TEAL }}
            >
              The architecture
            </div>
            <h2
              className="mt-3.5 text-[clamp(2.4rem,6vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.065em]"
              style={{ color: INK }}
            >
              Context goes in.
              <br />
              Useful work comes out.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#687875]">
              KiwiTeach is designed around a simple loop: understand the educational context, reason
              over it, then produce something useful.
            </p>
          </div>
          <div className="mt-14 grid gap-4 md:grid-cols-3">
            {LAYERS.map((layer) => (
              <div
                key={layer.step}
                className="min-h-[220px] rounded-[22px] border border-[#dbe5e1] p-7"
                style={{
                  background:
                    layer.tone === 'mint' ? '#DFF3E5' : layer.tone === 'ink' ? INK : '#fff',
                  color: layer.tone === 'ink' ? '#fff' : INK,
                }}
              >
                <small className="text-[10px] font-extrabold tracking-widest opacity-80">
                  {layer.step}
                </small>
                <h3 className="mt-11 text-[1.75rem] font-bold tracking-[-0.04em]">{layer.title}</h3>
                <p
                  className="mt-2.5 text-sm leading-relaxed"
                  style={{ color: layer.tone === 'ink' ? '#c0cfcc' : '#657572' }}
                >
                  {layer.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="home-cta"
        className="scroll-mt-24 px-4 py-24 text-center sm:px-6 md:py-32"
        style={{ background: LIME }}
      >
        <div className="mx-auto max-w-[760px]">
          <div
            className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
            style={{ color: TEAL }}
          >
            Build with context
          </div>
          <h2
            className="mx-auto mt-4 text-[clamp(2.4rem,6vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.065em]"
            style={{ color: INK }}
          >
            Teach. Assess. Understand.
          </h2>
          <p className="mx-auto mt-6 max-w-[600px] leading-relaxed text-[#46615d]">
            KiwiTeach is an education intelligence platform for institutions that want their data,
            content and everyday teaching work to become easier to use.
          </p>
          <div className="mt-8 flex justify-center">
            <LandingCtaButton onClick={onPrimaryCta} style={{ backgroundColor: INK }}>
              Talk to KiwiTeach
              <ArrowRight className="size-4" aria-hidden />
            </LandingCtaButton>
          </div>
          <p className="mt-4 text-sm text-[#46615d]/80">
            Or write to{' '}
            <a
              className="font-semibold underline decoration-[#063F40]/30 underline-offset-2"
              href={`mailto:${LANDING_CONTACT_EMAIL}`}
            >
              {LANDING_CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </section>

      <AnimatePresence>
        {openDemo ? (
          <motion.div
            className="fixed inset-0 z-60 flex items-center justify-center bg-[rgba(3,30,31,0.56)] p-4 backdrop-blur-[14px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpenDemo(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="landing-demo-title"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
              className="max-h-[90vh] w-full max-w-[1000px] overflow-auto rounded-[28px] p-6 shadow-[0_40px_120px_rgba(0,0,0,0.3)] sm:p-7"
              style={{ background: PAPER }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div
                    className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
                    style={{ color: TEAL }}
                  >
                    KiwiTeach live demo
                  </div>
                  <h2
                    id="landing-demo-title"
                    className="mt-2 text-2xl font-bold tracking-tight text-[#063F40] sm:text-[2.4rem] sm:leading-tight"
                  >
                    {openDemo.modalTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenDemo(null)}
                  className="grid size-[38px] shrink-0 place-items-center rounded-full border border-[#ccd9d5] bg-white text-[#063F40]"
                  aria-label="Close demo"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="mt-6 overflow-hidden rounded-[20px] border border-[#d9e4df] bg-white">
                <div className="border-b border-[#e4ebe8] px-4 py-3.5 text-xs text-[#687674]">
                  Interactive product preview · simulated workflow
                </div>
                <div className="grid gap-5 p-6 md:grid-cols-2 md:gap-6">
                  <div>
                    <div className="rounded-[15px] bg-[#063F40] p-4 text-[13px] leading-relaxed text-white">
                      {openDemo.prompt}
                    </div>
                    <div className="mt-3 rounded-[15px] bg-[#f2f7f4] p-4 text-[13px] leading-relaxed text-[#2e403e]">
                      Understood. Using exam pattern, batch context, topic coverage and requested
                      difficulty.
                    </div>
                  </div>
                  <div className="rounded-[15px] border border-[#dce7e2] p-4">
                    <h4 className="text-sm font-extrabold text-[#063F40]">{openDemo.result}</h4>
                    <div className="mt-4 space-y-2">
                      {openDemo.lines.map((line, i) => (
                        <motion.div
                          key={`${openDemo.key}-line-${i}`}
                          initial={{ width: '0%', opacity: 0 }}
                          animate={{
                            width: demoReady ? (line === 'short' ? '48%' : '100%') : '12%',
                            opacity: 1,
                          }}
                          transition={{ delay: 0.12 * i, duration: 0.45 }}
                          className={`h-2 rounded-full ${line === 'accent' ? 'bg-[#C4EB68]' : 'bg-[#d7e3df]'}`}
                        />
                      ))}
                    </div>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <span className="rounded-lg bg-[#063F40] px-3 py-2 text-[11px] font-bold text-white">
                        Preview output
                      </span>
                      <span className="rounded-lg bg-[#DFF3E5] px-3 py-2 text-[11px] font-bold text-[#063F40]">
                        Continue in workspace
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}
