import { ArrowRight, CheckCircle2, Sparkles, Star } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Dispatch, SetStateAction } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { LandingCtaButton, LandingKeywordLine } from './LandingCtaButton';
import { LandingHowItWorksSection } from './LandingHowItWorksSection';
import { HERO_FLOATING_INSIGHTS } from './landingContent';
import { containerVariants } from './landingPageShared';
import {
  homePills,
  LANDING_HERO_OUTCOME,
  LANDING_ICP_LINE,
  landingTheme,
  NEET_PREP_HERO_ALTS,
  NEET_TEST_PREP_HERO_SLIDES,
} from './theme';

/** NEET test prep landing page. */
export const renderTestPrep = ({
  isLoggedIn,
  onDashboardClick,
  onLoginClick,
  neetHeroSlideIdx,
  setNeetHeroSlideIdx,
  heroInsightIdx,
}: {
  isLoggedIn: boolean | undefined;
  onDashboardClick: (() => void) | undefined;
  onLoginClick: () => void;
  neetHeroSlideIdx: number;
  setNeetHeroSlideIdx: Dispatch<SetStateAction<number>>;
  heroInsightIdx: number;
}) => (
  <motion.div
    key="test-prep"
    initial="hidden"
    animate="visible"
    exit={{ opacity: 0, y: -20 }}
    variants={containerVariants}
    className="w-full"
  >
    <section
      id="test-prep-hero"
      className="relative border-b border-border bg-linear-to-br from-muted/80 via-background to-amber-50/30 px-4 pb-16 pt-32 md:px-6 md:pb-24 md:pt-28"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.9]"
        style={{ background: landingTheme.gradients.testPrepHeroWash }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{ background: landingTheme.gradients.glow }}
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <Star
          className="absolute right-[10%] top-[18%] size-3 fill-[#f2c44e]/22 text-[#f2c44e]/38"
          strokeWidth={1}
        />
        <Star
          className="absolute bottom-[40%] left-[4%] size-3.5 fill-[#f2c44e]/18 text-[#f2c44e]/32"
          strokeWidth={1}
        />
      </div>
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2">
        <div className="space-y-7">
          <Badge
            variant="outline"
            className="h-auto max-w-full flex-wrap gap-1.5 rounded-full border-border/80 bg-background/90 px-3 py-2 text-[10px] font-semibold uppercase leading-snug tracking-wider text-muted-foreground shadow-xs sm:text-[11px]"
          >
            <Sparkles className="size-3.5 shrink-0 text-emerald-600/90" aria-hidden />
            <span>NEET prep · schools &amp; coaching centres</span>
          </Badge>
          <h1 className="font-heading text-4xl font-semibold leading-[1.08] tracking-tight text-foreground md:text-5xl lg:text-6xl">
            Create question papers for NEET prep in minutes.
            <br />
            {/* biome-ignore format: these line breaks decide where React splits the text nodes; keep them as in the original page */}
            <span className="mt-1 block text-lg font-normal leading-snug tracking-tight text-muted-foreground sm:text-xl md:text-2xl lg:max-w-xl lg:text-[1.35rem]">
              Pick chapters and topics from what you taught. Choose how many Easy, Medium, and Hard
              questions you want. Then get{' '}
              <LandingKeywordLine>NEET-style MCQs</LandingKeywordLine> for{' '}
              <span className="font-medium text-foreground/90">online class mocks</span> or{' '}
              <span className="font-medium text-foreground/90">print-ready paper tests</span>.
            </span>
          </h1>
          <p className="max-w-xl text-sm font-medium text-foreground/80">{LANDING_ICP_LINE}</p>
          <div className="flex flex-wrap gap-2">
            {homePills.map((pill) => (
              <Badge
                key={pill}
                variant="secondary"
                className="h-auto gap-2 rounded-full border border-border/60 bg-background px-3 py-2 text-sm font-medium text-foreground"
              >
                {pill}
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden />
              </Badge>
            ))}
          </div>
          <LandingCtaButton onClick={isLoggedIn ? onDashboardClick : onLoginClick}>
            Build tests free
            <ArrowRight className="size-4" aria-hidden />
          </LandingCtaButton>
        </div>

        <div className="relative">
          <Card className="overflow-hidden border border-border/80 bg-card p-3 shadow-md">
            <CardContent className="p-0">
              <section
                className="relative min-h-[280px] overflow-hidden rounded-xl md:min-h-[420px]"
                aria-roledescription="carousel"
                aria-label="NEET prep in practice"
              >
                <AnimatePresence initial={false} mode="wait">
                  <motion.img
                    key={neetHeroSlideIdx}
                    src={NEET_TEST_PREP_HERO_SLIDES[neetHeroSlideIdx]}
                    alt={NEET_PREP_HERO_ALTS[neetHeroSlideIdx]}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 h-full w-full rounded-xl object-cover"
                    width={1280}
                    height={960}
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    decoding="async"
                    fetchPriority="high"
                    loading="eager"
                  />
                </AnimatePresence>
              </section>
              <div className="mt-3 flex justify-center gap-2">
                {NEET_TEST_PREP_HERO_SLIDES.map((_, i) => (
                  <button
                    key={NEET_TEST_PREP_HERO_SLIDES[i]}
                    type="button"
                    aria-label={`Hero image ${i + 1} of ${NEET_TEST_PREP_HERO_SLIDES.length}`}
                    aria-current={i === neetHeroSlideIdx ? 'true' : undefined}
                    onClick={() => setNeetHeroSlideIdx(i)}
                    className="h-2 w-2 rounded-full transition-opacity focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    style={{
                      backgroundColor:
                        i === neetHeroSlideIdx ? landingTheme.colors.navy : 'rgba(28,36,66,0.22)',
                      opacity: i === neetHeroSlideIdx ? 1 : 0.55,
                    }}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
          <div className="mt-3 max-w-full sm:max-w-md">
            <div className="rounded-lg border border-border bg-card px-3 py-2.5 shadow-xs">
              <AnimatePresence mode="wait">
                {(() => {
                  const item = HERO_FLOATING_INSIGHTS[heroInsightIdx];
                  const Hi = item.Icon;
                  return (
                    <motion.div
                      key={item.title}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      className="flex items-start gap-2.5"
                    >
                      <div className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-foreground ring-1 ring-[#f2c44e]/35">
                        <Hi className="size-4" strokeWidth={2} aria-hidden />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold leading-snug text-foreground">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                          {item.subtitle}
                        </p>
                      </div>
                    </motion.div>
                  );
                })()}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>

    <LandingHowItWorksSection />

    <section className="border-b border-zinc-200 bg-white px-4 py-16 md:px-6 md:py-24">
      <Card
        className="mx-auto max-w-5xl overflow-hidden border-0 text-white shadow-lg"
        style={{ backgroundColor: landingTheme.colors.navy }}
      >
        <CardContent className="px-6 py-12 text-center md:px-10 md:py-16">
          <h3 className="font-heading text-3xl font-semibold leading-tight md:text-5xl lg:text-6xl">
            Same-day tests.
            <br />
            <span className="text-white/90">Sane prep weeks.</span>
          </h3>
          <p className="mx-auto mb-9 mt-5 max-w-3xl text-lg text-white/90 md:text-xl">
            When the hall is booked and the batch is waiting, you shouldn&apos;t still be fixing
            margins and hunting MCQs. Your goal stays simple:{' '}
            <span className="font-medium text-white">{LANDING_HERO_OUTCOME.toLowerCase()}.</span>{' '}
            Start free, run your next practice paper from KiwiTeach, and skip the Sunday-night
            scramble.
          </p>
          <LandingCtaButton variant="white" onClick={isLoggedIn ? onDashboardClick : onLoginClick}>
            Start building tests
            <ArrowRight className="size-4" aria-hidden />
          </LandingCtaButton>
          <p className="mt-5 text-sm text-white/75">No credit card to try. Free tier available.</p>
        </CardContent>
      </Card>
    </section>

    <section className="border-b border-border bg-background px-4 py-20 md:px-6 md:py-32">
      <div className="mx-auto max-w-7xl">
        <div className="mb-16 text-center">
          <h2 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            Meet the founders
          </h2>
        </div>

        <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2 md:gap-8">
          <Card className="border-border/80 text-center shadow-xs">
            <CardContent className="space-y-6 p-8 md:p-10">
              <div className="mx-auto h-32 w-32 overflow-hidden rounded-full border border-border bg-muted">
                <img
                  src="https://picsum.photos/seed/rafeeque/200/200"
                  alt="Rafeeque Mavoor, CEO and co-founder of KiwiTeach"
                  className="h-full w-full object-cover"
                  width={200}
                  height={200}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <h4 className="font-heading text-xl font-semibold text-foreground">
                  Rafeeque Mavoor
                </h4>
                <p className="mt-1 text-sm font-medium text-primary">CEO &amp; Co-founder</p>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                IISER Thiruvananthapuram alumni. Building KiwiTeach so teachers spend less time
                inventing questions and more time moving students forward.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/80 text-center shadow-xs">
            <CardContent className="space-y-6 p-8 md:p-10">
              <div className="mx-auto h-32 w-32 overflow-hidden rounded-full border border-border bg-muted">
                <img
                  src="https://picsum.photos/seed/favaz/200/200"
                  alt="Favaz Ahammed, CTO and co-founder of KiwiTeach"
                  className="h-full w-full object-cover"
                  width={200}
                  height={200}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <h4 className="font-heading text-xl font-semibold text-foreground">
                  Favaz Ahammed
                </h4>
                <p className="mt-1 text-sm font-medium text-primary">CTO &amp; Co-founder</p>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                IISER Pune alumni. Focused on reliable AI workflows so faculty can trust what ships
                to the classroom.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  </motion.div>
);
