import {
  ArrowUp,
  BarChart3,
  FileText,
  LayoutDashboard,
  MessageSquarePlus,
  Mic,
  Monitor,
  Plus,
  Puzzle,
  Sun,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

const PROMPT = 'Create a 10-minute NEET practice set for Batch B2.';

const SIDEBAR_ITEMS = [
  { label: 'Overview', Icon: LayoutDashboard },
  { label: 'Class Tests', Icon: FileText },
  { label: 'Online Tests', Icon: Monitor },
  { label: 'Students', Icon: Users },
  { label: 'Reports', Icon: BarChart3 },
  { label: 'Skills', Icon: Puzzle },
] as const;

const CONTEXT_TAGS = [
  { label: 'NEET', hot: true },
  { label: 'Batch B2', hot: true },
  { label: "Today's topics", hot: false },
  { label: '10 questions', hot: false },
] as const;

const QUESTIONS = [
  {
    num: '01',
    kind: 'Statement-based',
    text: 'Which of the following statements about the topic taught today are correct?',
  },
  {
    num: '02',
    kind: 'Statement-based',
    text: 'Select the option that best explains the relationship between the two statements.',
  },
  {
    num: '03',
    kind: 'Assertion–Reason',
    text: 'Assertion (A) and Reason (R) both refer to the same classroom concept. Choose the correct option.',
  },
] as const;

type Phase = 'idle' | 'typing' | 'chips' | 'thinking' | 'paper';

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function greetingForNow() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning.';
  if (hour < 17) return 'Good afternoon.';
  return 'Good evening.';
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

export function LandingHeroWorkspace() {
  const reducedMotion = usePrefersReducedMotion();
  const greeting = useMemo(() => greetingForNow(), []);
  const [typed, setTyped] = useState(reducedMotion ? PROMPT : '');
  const [phase, setPhase] = useState<Phase>(reducedMotion ? 'paper' : 'idle');

  useEffect(() => {
    if (reducedMotion) {
      setTyped(PROMPT);
      setPhase('paper');
      return;
    }

    let cancelled = false;

    const run = async () => {
      while (!cancelled) {
        setTyped('');
        setPhase('idle');
        await wait(500);
        if (cancelled) return;
        setPhase('typing');
        for (let i = 1; i <= PROMPT.length; i += 1) {
          if (cancelled) return;
          setTyped(PROMPT.slice(0, i));
          await wait(22);
        }
        setPhase('chips');
        await wait(700);
        if (cancelled) return;
        setPhase('thinking');
        await wait(1200);
        if (cancelled) return;
        setPhase('paper');
        await wait(6200);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [reducedMotion]);

  const showCaret = phase === 'typing';
  const showChips = phase === 'chips' || phase === 'thinking' || phase === 'paper';
  const showPaper = phase === 'paper';
  const thinking = phase === 'thinking';
  const canSend = typed.trim().length > 0 && phase !== 'thinking';

  const revealPaper = () => {
    if (phase === 'paper') return;
    setTyped(PROMPT);
    setPhase('paper');
  };

  return (
    <div className="overflow-hidden rounded-[28px] border border-[#d8e2df] bg-white shadow-[0_22px_70px_rgba(6,63,64,0.13)] transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] hover:-translate-y-1">
      <div className="flex h-14 items-center gap-1.5 border-b border-[#e7ecea] px-4">
        <span className="size-2 rounded-full bg-[#c8d1cf]" />
        <span className="size-2 rounded-full bg-[#c8d1cf]" />
        <span className="size-2 rounded-full bg-[#c8d1cf]" />
        <span className="ml-2.5 text-xs text-[#75817f]">KiwiTeach / Teacher workspace</span>
      </div>

      <div className="grid min-h-[515px] lg:grid-cols-[235px_1fr]">
        <aside className="hidden border-r border-[#e5ebe8] px-4 py-6 lg:block">
          <div className="mb-7 text-[15px] font-extrabold tracking-tight text-[#063F40]">
            KiwiTeach
          </div>
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#dfe7e3] bg-white px-2.5 py-2 text-[13px] font-semibold text-[#063F40] shadow-xs">
            <span className="grid size-6 place-items-center rounded-full bg-[#063F40] text-white">
              <Plus className="size-3" strokeWidth={2.6} />
            </span>
            <span className="flex-1">New chat</span>
            <kbd className="rounded-md border border-[#dfe7e3] bg-[#f7f8f5] px-1.5 py-0.5 text-[10px] font-medium text-[#667574]">
              Ctrl K
            </kbd>
          </div>
          <p className="mb-1 px-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#81908d]">
            Workspace
          </p>
          <nav className="flex flex-col gap-px">
            {SIDEBAR_ITEMS.map(({ label, Icon }) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-lg px-2 py-2 text-[12.5px] text-[#687674]"
              >
                <Icon className="size-4 shrink-0 opacity-80" strokeWidth={1.8} />
                <span>{label}</span>
              </div>
            ))}
          </nav>
        </aside>

        <div className="relative bg-linear-to-b from-white to-[#fbfcfb] px-5 py-7 sm:px-8 lg:px-11">
          <div className="flex items-center justify-between">
            <div className="text-lg font-extrabold text-[#063F40]">Teacher workspace</div>
            <div className="rounded-full bg-[#eff8f1] px-2.5 py-1.5 text-[11px] font-medium text-[#007A73]">
              Context ready
            </div>
          </div>

          <div className="mx-auto mt-10 max-w-[780px] sm:mt-14">
            <div className="mb-5 flex items-center justify-center gap-2.5 sm:mb-6 sm:justify-start">
              <Sun className="size-7 text-amber-500" strokeWidth={1.6} />
              <p className="font-serif text-3xl tracking-tight text-[#063F40] sm:text-4xl">
                {greeting}
              </p>
            </div>

            <div className="rounded-[22px] border border-[#d8e2df] bg-white p-3.5 shadow-[0_12px_35px_rgba(6,63,64,0.06)]">
              <div className="flex items-end gap-1.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg text-[#687674]">
                  <Plus className="size-4" strokeWidth={2} />
                </span>
                <p
                  className="min-h-11 flex-1 px-1 py-2 text-[14px] leading-5 text-[#2e403e]"
                  aria-live="polite"
                >
                  {typed || <span className="text-[#8a9895]">Ask KiwiTeach anything…</span>}
                  {showCaret ? (
                    <span className="ml-0.5 inline-block h-4 w-[7px] translate-y-[2px] bg-[#007A73] align-middle animate-[kt-caret_1s_steps(1)_infinite]" />
                  ) : null}
                </p>
                <span className="grid size-7 shrink-0 place-items-center rounded-lg text-[#8a9895]">
                  <Mic className="size-3.5" strokeWidth={2} />
                </span>
                <span
                  className="grid size-7 shrink-0 place-items-center rounded-lg"
                  style={{
                    background: canSend ? '#063F40' : '#d8e2df',
                    color: canSend ? '#fff' : '#5f6f6c',
                  }}
                >
                  <ArrowUp className="size-4" strokeWidth={2.4} />
                </span>
              </div>
            </div>

            <AnimatePresence>
              {showChips ? (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {CONTEXT_TAGS.map((tag) => (
                      <span
                        key={tag.label}
                        className={`rounded-full border px-2.5 py-1.5 text-[11px] ${
                          tag.hot
                            ? 'border-[#c6e5d5] bg-[#DFF3E5] font-medium text-[#063F40]'
                            : 'border-[#d7e1de] text-[#5e6d6a]'
                        }`}
                      >
                        {tag.label}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={revealPaper}
                      className="rounded-full border border-[#dce4e1] bg-white px-3 py-2 text-xs text-[#445552] transition-colors hover:border-[#007A73] hover:text-[#007A73]"
                    >
                      Statement-based questions
                    </button>
                    <button
                      type="button"
                      onClick={revealPaper}
                      className="rounded-full border border-[#dce4e1] bg-white px-3 py-2 text-xs text-[#445552] transition-colors hover:border-[#007A73] hover:text-[#007A73]"
                    >
                      One minute each
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            <AnimatePresence>
              {thinking ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="mt-5 flex items-center gap-2 text-[13px] text-[#667574]"
                >
                  <span className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="size-1.5 rounded-full bg-[#007A73]"
                        style={{ animation: `kt-eq 900ms ease-in-out ${i * 140}ms infinite` }}
                      />
                    ))}
                  </span>
                  Using exam pattern, batch context, and today’s coverage…
                </motion.div>
              ) : null}
            </AnimatePresence>

            <AnimatePresence>
              {showPaper ? (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
                  className="mt-5 rounded-2xl border border-[#dbe5e1] bg-[#fbfdfc] p-4"
                >
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#063F40]">
                    <span>NEET PRACTICE · BATCH B2</span>
                    <span>10 MIN</span>
                  </div>
                  {QUESTIONS.map((q) => (
                    <div
                      key={q.num}
                      className="mt-3 border-t border-[#e7ecea] pt-3 text-xs leading-relaxed text-[#2e403e]"
                    >
                      <b className="mb-1 block font-extrabold">
                        {q.num}. {q.kind}
                      </b>
                      {q.text}
                    </div>
                  ))}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-lg bg-[#063F40] px-3 py-2 text-[11px] font-bold text-white">
                      Edit question paper
                    </span>
                    <span className="rounded-lg bg-[#DFF3E5] px-3 py-2 text-[11px] font-bold text-[#063F40]">
                      Assign online
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#667574]">
                      <MessageSquarePlus className="size-3.5" />
                      10 questions ready
                    </span>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
