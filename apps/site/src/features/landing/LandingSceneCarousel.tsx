import { AnimatePresence, motion } from 'motion/react';
import type React from 'react';
import { useEffect, useState } from 'react';

type Slide = {
  src: string;
  alt: string;
};

type LandingSceneCarouselProps = {
  slides: readonly Slide[];
  active: number;
  onChange: (index: number) => void;
  ariaLabel: string;
  className?: string;
  imageClassName?: string;
  minHeightClass?: string;
  dotActive?: string;
  dotIdle?: string;
  children?: React.ReactNode;
  showDots?: boolean;
};

export function LandingSceneCarousel({
  slides,
  active,
  onChange,
  ariaLabel,
  className = '',
  imageClassName = 'object-cover',
  minHeightClass = 'min-h-[300px] md:min-h-[420px]',
  dotActive = '#007A73',
  dotIdle = 'rgba(6,63,64,0.22)',
  children,
  showDots = true,
}: LandingSceneCarouselProps) {
  const slide = slides[active];

  return (
    <div className={className}>
      <div
        className={`relative overflow-hidden ${minHeightClass}`}
        role="region"
        aria-roledescription="carousel"
        aria-label={ariaLabel}
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.img
            key={slide.src}
            src={slide.src}
            alt={slide.alt}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute inset-0 h-full w-full ${imageClassName}`}
            width={1280}
            height={960}
            sizes="(max-width: 1024px) 100vw, 50vw"
            decoding="async"
            fetchPriority={active === 0 ? 'high' : 'low'}
            loading={active === 0 ? 'eager' : 'lazy'}
          />
        </AnimatePresence>
        {children}
      </div>
      {showDots && slides.length > 1 ? (
        <div className="mt-3 flex justify-center gap-2">
          {slides.map((item, i) => (
            <button
              key={item.src}
              type="button"
              aria-label={`Show scene ${i + 1} of ${slides.length}`}
              aria-current={i === active ? 'true' : undefined}
              onClick={() => onChange(i)}
              className="h-2 w-2 rounded-full transition-opacity focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007A73]"
              style={{
                backgroundColor: i === active ? dotActive : dotIdle,
                opacity: i === active ? 1 : 0.55,
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

const HERO_STACK = [
  { title: 'Lesson plan generated', sub: 'Saved 2 hours of prep time' },
  { title: 'Class quiz ready', sub: 'Aligned to this week’s chapter' },
  { title: 'Feedback drafted', sub: 'Personalised notes for your batch' },
] as const;

export function LandingHeroPhotoStack() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIdx((i) => (i + 1) % HERO_STACK.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, []);

  const active = HERO_STACK[idx];

  return (
    <div className="pointer-events-none absolute bottom-5 left-5 w-[min(100%,17rem)] sm:w-[min(100%,20rem)]">
      <div
        className="absolute bottom-0 left-2 right-0 top-2 translate-x-2 translate-y-2 rounded-xl border border-white/40 bg-white/40 shadow-md"
        aria-hidden
      />
      <div
        className="absolute bottom-0 left-1 right-0 top-1 translate-x-1 translate-y-1 rounded-xl border border-white/50 bg-white/60 shadow-md"
        aria-hidden
      />
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={active.title}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="relative rounded-xl border border-[#d8e2df] bg-white p-3 shadow-[0_12px_28px_rgba(6,63,64,0.12)]"
        >
          <p className="text-sm font-semibold text-[#063F40]">{active.title}</p>
          <p className="mt-0.5 text-xs text-[#667574]">{active.sub}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
