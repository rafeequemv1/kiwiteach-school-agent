import { ArrowRight } from 'lucide-react';
import { LandingCtaButton } from './LandingCtaButton';
import { CONTEXTS, INK, LAYERS, LIME, NAVY, ORBIT_NODES, TEAL } from './landingHomeContent';
import { LANDING_CONTACT_EMAIL } from './theme';

/** Orbit diagram: one assistant connected to every part of school work. */
export function LandingHomeOrbitSection() {
  return (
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
  );
}

/** The layers KiwiTeach understands (curriculum, classes, results, …). */
export function LandingHomeIntelligenceSection() {
  return (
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
                background: layer.tone === 'mint' ? '#DFF3E5' : layer.tone === 'ink' ? INK : '#fff',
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
  );
}

/** Closing call to action and contact line. */
export function LandingHomeClosingSection({ onPrimaryCta }: { onPrimaryCta: () => void }) {
  return (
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
  );
}
