import { type AccountType, routes } from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type MessageKey, t } from '../../i18n';
import { api } from '../../lib/api';
import { Logo } from '../../ui';

const CHOICES: { type: AccountType; title: MessageKey; hint: MessageKey }[] = [
  { type: 'student', title: 'accountType.student', hint: 'accountType.studentHint' },
  { type: 'teacher', title: 'accountType.teacher', hint: 'accountType.teacherHint' },
];

/** Asked once, after the first sign-in: the old sign-up asked the same. */
export function ChooseAccountType() {
  const queryClient = useQueryClient();
  const choose = useMutation({
    mutationFn: (accountType: AccountType) => api(routes.setAccountType, { body: { accountType } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });

  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-4 py-12">
      <Logo />
      <div className="grid gap-1">
        <h1 className="text-xl font-semibold">{t('accountType.title')}</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">{t('accountType.subtitle')}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {CHOICES.map((choice) => (
          <button
            key={choice.type}
            type="button"
            disabled={choose.isPending}
            onClick={() => choose.mutate(choice.type)}
            className="grid gap-1 rounded-xl border-2 border-stone-200 bg-white p-4 text-left hover:border-kiwi-500 focus-visible:outline-2 focus-visible:outline-kiwi-600 focus-visible:outline-offset-2 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-900"
          >
            <span className="font-semibold">{t(choice.title)}</span>
            <span className="text-sm text-stone-600 dark:text-stone-400">{t(choice.hint)}</span>
          </button>
        ))}
      </div>
      {choose.isError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {t('error.generic')}
        </p>
      )}
    </main>
  );
}
