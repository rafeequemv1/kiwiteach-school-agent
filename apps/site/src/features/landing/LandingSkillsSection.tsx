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
import {
  CalendarPreview,
  DescriptivePreview,
  FlashcardsPreview,
  INK,
  LessonPlanPreview,
  LIME,
  McqPreview,
  MINT,
  MindmapPreview,
  PresentationPreview,
  TEAL,
} from './LandingSkillsPreviews';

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
