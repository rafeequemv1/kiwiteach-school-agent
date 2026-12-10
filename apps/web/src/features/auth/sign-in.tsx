import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { auth } from '../../lib/auth';
import { Button, Field, Logo } from '../../ui';

type Step = 'email' | 'sending' | 'code' | 'verifying';

/**
 * Passwordless sign-in. Supabase emails a link and a one-time code; the code
 * lets a teacher read the email on a phone and sign in on a shared computer.
 */
export function SignIn() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function sendLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep('sending');
    setError(null);
    const { error: failed } = await auth().signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    setStep(failed ? 'email' : 'code');
    if (failed) setError(t('signIn.failed'));
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep('verifying');
    setError(null);
    const { error: failed } = await auth().verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    });
    // On success the session listener swaps this screen out.
    if (failed) {
      setStep('code');
      setError(t('signIn.codeFailed'));
    }
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-4 py-12">
      <Logo />
      <div className="grid gap-2">
        <h1 className="font-semibold text-2xl">{t('signIn.title')}</h1>
        <p className="text-stone-700 dark:text-stone-300">{t('signIn.subtitle')}</p>
      </div>

      {step === 'email' || step === 'sending' ? (
        <form onSubmit={sendLink} className="grid gap-4">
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
            {t('signIn.sent', { email: email.trim() })}
          </p>
          <Field
            label={t('signIn.code')}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <Button type="submit" disabled={step === 'verifying'}>
            {step === 'verifying' ? t('signIn.verifying') : t('signIn.verify')}
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </main>
  );
}
