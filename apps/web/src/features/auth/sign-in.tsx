import {
  APP_PATH,
  ApiCallError,
  GOOGLE_SIGN_IN_PATH,
  routes,
  SIGN_IN_CODE_LENGTH,
  safeReturnPath,
} from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { errorMessage, type MessageKey, t } from '../../i18n';
import { api } from '../../lib/api';
import { Button, Field, Logo } from '../../ui';
import { useResetSession } from './use-me';

type Step = 'email' | 'sending' | 'code' | 'verifying';

const GOOGLE_ERRORS: Record<string, MessageKey> = {
  google_expired: 'signIn.googleExpired',
  google_cancelled: 'signIn.googleCancelled',
  google_failed: 'signIn.googleFailed',
};

/** A Google sign-in error passed back in the URL, read once and then removed. */
function takeRedirectError(): string | null {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('sign_in_error');
  if (!code) return null;
  url.searchParams.delete('sign_in_error');
  window.history.replaceState(null, '', url);
  const key = GOOGLE_ERRORS[code];
  return key ? t(key) : t('error.generic');
}

/** A page on the public site that sent the person here (`/app?return=/neet-pyq`). */
const returnPath = safeReturnPath(new URL(window.location.href).searchParams.get('return'));
const returnsToSite = !returnPath.startsWith(APP_PATH);

function messageFor(err: unknown, fallback: MessageKey): string {
  return (err instanceof ApiCallError && errorMessage(err.code)) || t(fallback);
}

/**
 * Passwordless sign-in: a 6-digit code by email (works on any device, and on
 * a shared school computer), or Google when it is set up.
 */
export function SignIn() {
  const resetSession = useResetSession();
  const methods = useQuery({
    queryKey: ['sign-in-methods'],
    queryFn: ({ signal }) => api(routes.signInMethods, { signal }),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(takeRedirectError);

  async function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setStep('sending');
    setError(null);
    try {
      await api(routes.emailStart, { body: { email } });
      setCode('');
      setStep('code');
    } catch (err) {
      setStep(step === 'sending' ? 'email' : step);
      setError(messageFor(err, 'signIn.failed'));
      if (err instanceof ApiCallError && err.code === 'code_rate_limited') setStep('code');
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep('verifying');
    setError(null);
    try {
      await api(routes.emailVerify, { body: { email, code } });
      if (returnsToSite) return window.location.assign(returnPath);
      await resetSession(); // Loads the signed-in user; this screen is then replaced.
    } catch (err) {
      setStep('code');
      setError(messageFor(err, 'signIn.codeFailed'));
    }
  }

  const onEmailStep = step === 'email' || step === 'sending';

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-4 py-12">
      <Logo />
      <div className="grid gap-2">
        <h1 className="font-semibold text-2xl">{t('signIn.title')}</h1>
        <p className="text-stone-700 dark:text-stone-300">{t('signIn.subtitle')}</p>
      </div>

      {onEmailStep ? (
        <form onSubmit={sendCode} className="grid gap-4">
          <Field
            label={t('signIn.email')}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" disabled={step === 'sending'}>
            {step === 'sending' ? t('signIn.sending') : t('signIn.submit')}
          </Button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="grid gap-4">
          <p
            role="status"
            className="rounded-lg bg-kiwi-50 p-3 text-kiwi-800 dark:bg-kiwi-800/30 dark:text-kiwi-100"
          >
            {t('signIn.sent', { email: email.trim().toLowerCase() })}
          </p>
          <Field
            label={t('signIn.code')}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern={`[0-9]{${SIGN_IN_CODE_LENGTH}}`}
            maxLength={SIGN_IN_CODE_LENGTH}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <Button type="submit" disabled={step === 'verifying'}>
            {step === 'verifying' ? t('signIn.verifying') : t('signIn.verify')}
          </Button>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <button type="button" className="underline" onClick={() => sendCode()}>
              {t('signIn.resend')}
            </button>
            <button type="button" className="underline" onClick={() => setStep('email')}>
              {t('signIn.changeEmail')}
            </button>
          </div>
        </form>
      )}

      {methods.data?.google && onEmailStep && (
        <div className="grid gap-4">
          <p className="text-center text-sm text-stone-600 dark:text-stone-400">{t('signIn.or')}</p>
          <a
            href={
              returnsToSite
                ? `${GOOGLE_SIGN_IN_PATH}?return=${encodeURIComponent(returnPath)}`
                : GOOGLE_SIGN_IN_PATH
            }
            className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-center font-medium text-stone-900 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-kiwi-600 focus-visible:outline-offset-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800"
          >
            {t('signIn.google')}
          </a>
        </div>
      )}

      {error && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </main>
  );
}
