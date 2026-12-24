import {
  type AccountType,
  APP_PATH,
  examYears,
  ONBOARDING_CLASSES,
  ONBOARDING_EXAMS,
  ONBOARDING_SUBJECTS,
  type OnboardingBody,
  type ResponseOf,
  routes,
  safeReturnPath,
  WELCOME_PATH,
} from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, type LucideIcon, Presentation } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import type * as z from 'zod';
import { type MessageKey, t } from '../../i18n';
import { api } from '../../lib/api';
import { Button, Logo } from '../../ui';
import { failureText } from '../review/errors';
import { ME_KEY } from './use-me';

type Me = ResponseOf<typeof routes.me>;
type Answers = z.output<typeof OnboardingBody>;

const ROLES: { type: AccountType; title: MessageKey; hint: MessageKey; icon: LucideIcon }[] = [
  {
    type: 'student',
    title: 'accountType.student',
    hint: 'accountType.studentHint',
    icon: GraduationCap,
  },
  {
    type: 'teacher',
    title: 'accountType.teacher',
    hint: 'accountType.teacherHint',
    icon: Presentation,
  },
];

/** Where the welcome page hands over to: the page they came from, never itself. */
function welcomeTarget(): string {
  const target = safeReturnPath(new URLSearchParams(window.location.search).get('return'));
  return target.startsWith(WELCOME_PATH) ? APP_PATH : target;
}

/** /app/welcome for someone who has already answered: straight on. */
export function LeaveWelcome() {
  useEffect(() => window.location.replace(welcomeTarget()), []);
  return null;
}

/**
 * Asked once, after signing up: student or teacher, then the exam and year
 * they prepare for, or the classes and subjects they teach. Every
 * question needs an answer. Operators see them in Admin > Onboarding.
 */
export function Onboarding({ me }: { me: Me }) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<AccountType | null>(null);
  const [exams, setExams] = useState<Answers['exams']>([]);
  const [year, setYear] = useState<number | null | undefined>(undefined);
  const [classes, setClasses] = useState<Answers['classes']>([]);
  const [subjects, setSubjects] = useState<Answers['subjects']>([]);
  const save = useMutation({
    mutationFn: (body: Answers) => api(routes.saveOnboarding, { body }),
    onSuccess: () => {
      if (window.location.pathname === WELCOME_PATH) window.location.replace(welcomeTarget());
      else void queryClient.invalidateQueries({ queryKey: ME_KEY });
    },
  });
  // Leaving the page after a save takes a moment; the buttons stay off meanwhile.
  const busy = save.isPending || save.isSuccess;

  if (!role) {
    return (
      <Screen step={1} title={t('onboarding.roleTitle')} subtitle={t('onboarding.roleHint')}>
        <div className="grid gap-4 sm:grid-cols-2">
          {ROLES.map((r) => (
            <button
              key={r.type}
              type="button"
              onClick={() => setRole(r.type)}
              className="group flex items-center gap-4 rounded-2xl border-2 border-kiwi-border-strong bg-kiwi-surface p-5 text-left shadow-sm transition hover:border-brand-600 hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand-500 focus-visible:outline-offset-2 sm:flex-col sm:items-start sm:p-6"
            >
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-500/15 text-brand-700 dark:text-brand-500">
                <r.icon aria-hidden="true" className="size-7" />
              </span>
              <span className="grid gap-1">
                <span className="font-semibold text-lg">{t(r.title)}</span>
                <span className="text-kiwi-muted text-sm">{t(r.hint)}</span>
                {me.user.accountType === r.type && (
                  <span className="font-medium text-brand-700 text-xs dark:text-brand-500">
                    {t('onboarding.current')}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      </Screen>
    );
  }

  const student = role === 'student';
  const ready = student
    ? exams.length > 0 && year !== undefined
    : classes.length > 0 && subjects.length > 0;
  return (
    <Screen
      step={2}
      title={t(student ? 'onboarding.studentTitle' : 'onboarding.teacherTitle')}
      subtitle={t('onboarding.why')}
    >
      <form
        className="grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready || busy) return;
          save.mutate({
            accountType: role,
            exams,
            targetYear: year ?? null,
            classes,
            subjects,
          });
        }}
      >
        {student ? (
          <>
            <Question label={t('onboarding.exams')} hint={t('onboarding.many')}>
              {ONBOARDING_EXAMS.map((id) => (
                <Choice
                  key={id}
                  on={exams.includes(id)}
                  onClick={() => setExams(toggle(exams, id))}
                >
                  {t(`onboarding.exam.${id}`)}
                </Choice>
              ))}
            </Question>
            <Question label={t('onboarding.year')}>
              {examYears(new Date()).map((y) => (
                <Choice key={y} on={year === y} onClick={() => setYear(y)}>
                  {y}
                </Choice>
              ))}
              <Choice on={year === null} onClick={() => setYear(null)}>
                {t('onboarding.notSure')}
              </Choice>
            </Question>
          </>
        ) : (
          <>
            <Question label={t('onboarding.classes')} hint={t('onboarding.many')}>
              {ONBOARDING_CLASSES.map((id) => (
                <Choice
                  key={id}
                  on={classes.includes(id)}
                  onClick={() => setClasses(toggle(classes, id))}
                >
                  {t(`onboarding.class.${id}`)}
                </Choice>
              ))}
            </Question>
            <Question label={t('onboarding.subjects')} hint={t('onboarding.many')}>
              {ONBOARDING_SUBJECTS.map((id) => (
                <Choice
                  key={id}
                  on={subjects.includes(id)}
                  onClick={() => setSubjects(toggle(subjects, id))}
                >
                  {t(`onboarding.subject.${id}`)}
                </Choice>
              ))}
            </Question>
          </>
        )}
        {save.error && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {failureText(save.error)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!ready || busy}>
            {t('onboarding.continue')}
          </Button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              save.reset();
              setRole(null);
            }}
            className="ml-auto text-kiwi-muted text-sm underline underline-offset-2 hover:text-kiwi-text"
          >
            {t(student ? 'onboarding.notStudent' : 'onboarding.notTeacher')}
          </button>
        </div>
      </form>
    </Screen>
  );
}

function toggle<T>(list: T[], id: T): T[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function Screen({
  step,
  title,
  subtitle,
  children,
}: {
  step: 1 | 2;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 px-4 py-12">
      <Logo />
      <div className="grid gap-1">
        <p className="font-medium text-kiwi-muted text-xs">{t('onboarding.step', { step })}</p>
        <h1 className="font-semibold text-2xl">{title}</h1>
        <p className="text-kiwi-muted text-sm">{subtitle}</p>
      </div>
      {children}
    </main>
  );
}

function Question({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-medium text-sm">
        {label} {hint && <span className="font-normal text-kiwi-muted text-xs">{hint}</span>}
      </legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Choice({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="min-h-11 rounded-xl border-2 border-kiwi-border bg-kiwi-surface px-4 text-sm hover:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-500 focus-visible:outline-offset-2 aria-pressed:border-brand-600 aria-pressed:bg-brand-500/10 aria-pressed:font-semibold"
    >
      {children}
    </button>
  );
}
