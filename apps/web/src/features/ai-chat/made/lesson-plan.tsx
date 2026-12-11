import { t } from '../../../i18n';
import { MathText } from '../../question-bank/math';
import { type LessonPlan, lessonPlanEmpty, parseLessonPlan } from './parse-skills';
import { DownloadButton, fileName, PrintButton, saveFile, usePrint } from './print';

/**
 * A lesson plan the assistant wrote, laid out like a printed plan: details,
 * objectives, materials, a timed table of activities, assessment and
 * homework. Print gives the same page (or a PDF); Markdown saves the text.
 */
export function LessonPlanView({ source }: { source: string }) {
  const plan = parseLessonPlan(source);
  const { print, portal } = usePrint();
  if (lessonPlanEmpty(plan))
    return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  const title = plan.title || t('skills.lessonplan');
  return (
    <figure className="grid min-w-0 gap-3">
      <figcaption className="sr-only">{t('skills.lessonplan')}</figcaption>
      <div className="rounded-xl border border-kiwi-border bg-white p-4 text-slate-900 sm:p-5">
        <PlanBody plan={plan} title={title} />
      </div>
      <div className="flex flex-wrap gap-2">
        <PrintButton
          label={t('skills.printPdf')}
          onClick={() => print(<PlanBody plan={plan} title={title} />)}
        />
        <DownloadButton
          label={t('skills.markdown')}
          onClick={() =>
            saveFile(`${fileName(title, 'lesson-plan')}.md`, 'text/markdown;charset=utf-8', source)
          }
        />
      </div>
      {portal}
    </figure>
  );
}

function PlanBody({ plan, title }: { plan: LessonPlan; title: string }) {
  const details = [
    plan.className && t('skills.class', { value: plan.className }),
    plan.subject && t('skills.subject', { value: plan.subject }),
    plan.duration && t('skills.duration', { minutes: plan.duration }),
  ].filter(Boolean);
  return (
    <article aria-label={title} className="grid gap-3 text-[13px] leading-relaxed">
      <header className="border-black border-b-[1.5pt] pb-2">
        <h2 className="font-bold text-[17px]">
          <MathText text={title} />
        </h2>
        {details.length > 0 && <p className="text-[12px] text-slate-600">{details.join(' · ')}</p>}
      </header>
      <List title={t('skills.objectives')} items={plan.objectives} />
      <List title={t('skills.materials')} items={plan.materials} />
      {plan.activities.length > 0 && (
        <section className="made-card grid gap-1.5">
          <h3 className="font-semibold text-[14px]">{t('skills.activities')}</h3>
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-slate-300 border-b">
                <th className="w-16 py-1 pr-2 font-semibold">{t('skills.minutes')}</th>
                <th className="w-32 py-1 pr-2 font-semibold">{t('skills.activity')}</th>
                <th className="py-1 font-semibold">{t('skills.whatHappens')}</th>
              </tr>
            </thead>
            <tbody>
              {plan.activities.map((a, i) => (
                <tr key={i} className="border-slate-200 border-b align-top">
                  <td className="py-1.5 pr-2 tabular-nums">{a.minutes ?? ''}</td>
                  <td className="py-1.5 pr-2 font-medium">
                    <MathText text={a.name} />
                  </td>
                  <td className="py-1.5">
                    <MathText text={a.detail} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <List title={t('skills.assessment')} items={plan.assessment} />
      <List title={t('skills.homework')} items={plan.homework} />
      {plan.extra.map((s, i) => (
        <List key={i} title={s.heading} items={s.items} />
      ))}
    </article>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="made-card grid gap-1">
      <h3 className="font-semibold text-[14px]">{title}</h3>
      <ul className="grid list-disc gap-0.5 pl-5">
        {items.map((item, i) => (
          <li key={i}>
            <MathText text={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}
