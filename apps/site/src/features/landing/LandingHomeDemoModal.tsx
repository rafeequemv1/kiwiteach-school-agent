import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Dispatch, SetStateAction } from 'react';
import { type DemoCard, PAPER, TEAL } from './landingHomeContent';

/** Modal that plays one demo card: the request, then the result. */
export function LandingHomeDemoModal({
  openDemo,
  setOpenDemo,
  demoReady,
}: {
  openDemo: DemoCard | null;
  setOpenDemo: Dispatch<SetStateAction<DemoCard | null>>;
  demoReady: boolean;
}) {
  return (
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
  );
}
