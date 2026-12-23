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
import { type ReactNode, useEffect, useState } from 'react';
import type * as z from 'zod';
import { type MessageKey, t } from '../../i18n';
import { api } from '../../lib/api';
import { Button, Logo, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { ME_KEY } from './use-me';

type Me = ResponseOf<typeof routes.me>;
type Answers = z.output<typeof OnboardingBody>;

const ROLES: { type: AccountType; title: MessageKey; hint: MessageKey }[] = [
  { type: 'student', title: 'accountType.student', hint: 'accountType.studentHint' },
  { type: 'teacher', title: 'accountType.teacher', hint: 'accountType.teacherHint' },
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
 * they prepare for, or the classes and subjects they teach. The second part
 * can be skipped. Operators see the answers in Admin > Onboarding.
 */
export function Onboarding({ me }: { me: Me }) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<AccountType | null>(me.user.accountType);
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
      <Screen title={t('accountType.title')} subtitle={t('onboarding.roleHint')}>
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLES.map((r) => (
            <button
              key={r.type}
              type="button"
              onClick={() => setRole(r.type)}
              className="grid gap-1 rounded-xl border-2 border-kiwi-border bg-kiwi-surface p-4 text-left hover:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-500 focus-visible:outline-offset-2"
            >
              <span className="font-semibold">{t(r.title)}</span>
              <span className="text-kiwi-muted text-sm">{t(r.hint)}</span>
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
            skipped: false,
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
          <QuietButton
            type="button"
            disabled={busy}
            onClick={() =>
              save.mutate({
                accountType: role,
                exams: [],
                targetYear: null,
                classes: [],
                subjects: [],
                skipped: true,
              })
            }
          >
            {t('onboarding.skip')}
          </QuietButton>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              save.reset();
              setRole(student ? 'teacher' : 'student');
            }}
            className="ml-auto text-kiwi-muted text-sm underline underline-offset-2 hover:text-kiwi-text"
          >
            {t(student ? 'onboarding.toTeacher' : 'onboarding.toStudent')}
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
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-6 px-4 py-12">
      <Logo />
      <div className="grid gap-1">
        <h1 className="font-semibold text-xl">{title}</h1>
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
