import type React from 'react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { KiwiTeachLogoMark } from '../features/landing/KiwiTeachLogoMark';
import { pathForAuthMode } from '../features/landing/marketingRoutes';
import { landingTheme } from '../features/landing/theme';
import { kiwiApi } from '../lib/kiwiApi';
import { GoogleButton } from './GoogleButton';
import { TryDemoButton } from './TryDemoButton';
import { useGoogleOneTap } from './useGoogleOneTap';

/**
 * The old sign-in card, same look, at the same addresses (/login, /signup).
 * Passwords lived in Supabase and could not move, so people sign in with a
 * 6-digit code sent by email (or Google). A new email gets an account.
 */
type Mode = 'login' | 'signup';
type Step = 'email' | 'code';
type SignupRole = 'student' | 'teacher';

const APP_PATH = '/app';
const CODE_LENGTH = 6;

const GOOGLE_ERRORS: Record<string, string> = {
  google_expired: 'That Google sign-in took too long. Please try again.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_failed: 'Google sign-in did not work. Please try again or use an email code.',
};

/** Same rule as the server: only a path on this site. */
function returnPath(): string {
  const value = new URLSearchParams(window.location.search).get('return');
  if (
    !value?.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    value.length > 512
  ) {
    return APP_PATH;
  }
  return value;
}

function takeRedirectError(): string | null {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('sign_in_error');
  if (!code) return null;
  url.searchParams.delete('sign_in_error');
  window.history.replaceState(null, '', url);
  return GOOGLE_ERRORS[code] ?? 'Sign-in did not work. Please try again.';
}

const message = (err: unknown) =>
  err instanceof Error ? err.message : 'Something went wrong. Please try again.';

const SignInPage: React.FC<{ initialMode: Mode }> = ({ initialMode }) => {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(takeRedirectError);
  const [notice, setNotice] = useState<string | null>(null);
  const [google, setGoogle] = useState(false);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [signupRole, setSignupRole] = useState<SignupRole>('student');
  const target = returnPath();

  useEffect(() => {
    // Already signed in: go straight on.
    fetch('/api/me', { headers: { accept: 'application/json' } })
      .then((res) => res.ok && window.location.replace(target))
      .catch(() => undefined);
    kiwiApi<{ google: boolean; googleClientId?: string | null }>('/api/auth/methods')
      .then((m) => {
        setGoogle(m.google);
        setGoogleClientId(m.googleClientId ?? null);
      })
      .catch(() => undefined);
  }, [target]);

  useGoogleOneTap(googleClientId, target, setError);

  useEffect(() => {
    const path = pathForAuthMode(mode);
    if (window.location.pathname !== path) {
      window.history.replaceState(null, '', path + window.location.search);
    }
  }, [mode]);

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await kiwiApi('/api/auth/email/start', { method: 'POST', body: JSON.stringify({ email }) });
      setCode('');
      setStep('code');
      setNotice(`We sent a ${CODE_LENGTH}-digit code to ${email.trim()}. It works for 10 minutes.`);
    } catch (err) {
      setError(message(err));
    } finally {
      setLoading(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await kiwiApi('/api/auth/email/verify', {
        method: 'POST',
        body: JSON.stringify({ email, code }),
      });
      if (mode === 'signup') {
        // Best effort: the app asks again if this did not save.
        await kiwiApi('/api/me/account-type', {
          method: 'PATCH',
          body: JSON.stringify({ accountType: signupRole }),
        }).catch(() => undefined);
      }
      // New people answer two questions first; the app asks by itself.
      const me = await kiwiApi<{ onboarded?: boolean }>('/api/me').catch(() => null);
      const inApp = target === APP_PATH || target.startsWith(`${APP_PATH}/`);
      window.location.assign(
        me?.onboarded === false && !inApp
          ? `${APP_PATH}/welcome?return=${encodeURIComponent(target)}`
          : target,
      );
    } catch (err) {
      setError(message(err));
      setLoading(false);
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setStep('email');
    setError(null);
    setNotice(null);
  };

  const signup = mode === 'signup';
  const title = step === 'code' ? 'Check your email' : signup ? 'Create account' : 'Sign in';
  const description =
    step === 'code'
      ? 'Enter the code we emailed you.'
      : signup
        ? 'Start with a student or teacher account.'
        : 'Enter your email to access your workspace.';
  const googleHref = `/api/auth/google/start${target === APP_PATH ? '' : `?return=${encodeURIComponent(target)}`}`;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-linear-to-br from-teal-50/50 via-[#f5f6fb] to-indigo-50/40 p-4 font-sans">
      <div className="mb-5 flex flex-col items-center gap-2.5 text-center">
        <KiwiTeachLogoMark
          className="h-10 w-10 rounded-[11px] opacity-[0.92] shadow-xs ring-1 ring-black/4"
          decorative
        />
        <p className="text-[13px] font-medium tracking-tight text-zinc-500">
          Welcome to <span className="text-zinc-800">KiwiTeach</span>
        </p>
      </div>
      <Card
        size="sm"
        className={cn(
          'w-full max-w-[360px] overflow-hidden shadow-md',
          signup
            ? 'ring-2 ring-teal-400/30 shadow-[0_12px_40px_-12px_rgba(20,180,160,0.35)]'
            : 'ring-1 ring-zinc-200/80',
        )}
      >
        <CardHeader
          className={cn(
            'space-y-1 border-b pb-3',
            signup
              ? 'border-teal-200/50 bg-linear-to-br from-teal-50/95 via-white to-indigo-50/40'
              : 'border-border/60',
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle
                className={cn(
                  'text-base',
                  signup &&
                    'bg-linear-to-r from-teal-700 to-indigo-800 bg-clip-text text-transparent',
                )}
              >
                {title}
              </CardTitle>
              <CardDescription className="text-xs leading-snug">{description}</CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="-mt-1 -mr-1 h-7 px-2 text-xs"
              onClick={() => window.location.assign('/')}
            >
              Home
            </Button>
          </div>
          {step === 'code' && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-7 w-fit px-2 text-xs text-muted-foreground"
              onClick={() => switchMode(mode)}
            >
              ← Use a different email
            </Button>
          )}
        </CardHeader>

        <CardContent className="pt-4">
          <form onSubmit={step === 'email' ? sendCode : verify} className="space-y-3">
            {step === 'email' ? (
              <div className="space-y-1.5">
                <Label htmlFor="auth-email" className="text-xs text-muted-foreground">
                  Email
                </Label>
                <Input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@school.edu"
                  className="h-9"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="auth-code" className="text-xs text-muted-foreground">
                    Sign-in code
                  </Label>
                  <button
                    type="button"
                    className="text-[11px] font-medium text-primary underline-offset-2 hover:underline disabled:opacity-50"
                    disabled={loading}
                    onClick={() => void sendCode()}
                  >
                    Send again
                  </button>
                </div>
                <Input
                  id="auth-code"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern={`[0-9]{${CODE_LENGTH}}`}
                  maxLength={CODE_LENGTH}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  className="h-9 text-center font-mono tracking-[0.4em]"
                  autoFocus
                />
              </div>
            )}

            {signup && step === 'email' && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-teal-900/80">I am a</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(['student', 'teacher'] as const).map((role) => (
                    <Button
                      key={role}
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-pressed={signupRole === role}
                      className={cn(
                        'h-8 border-2 text-xs font-medium capitalize transition-all',
                        signupRole === role
                          ? 'border-teal-500 bg-teal-50 text-teal-900 shadow-xs ring-1 ring-teal-400/40'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:border-teal-200 hover:bg-teal-50/50',
                      )}
                      onClick={() => setSignupRole(role)}
                    >
                      {role}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div
                className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                role="alert"
              >
                {error}
              </div>
            )}
            {notice && !error && (
              <div className="rounded-md border border-emerald-200/80 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {notice}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="h-9 w-full border-0 text-sm font-medium text-white shadow-xs hover:opacity-95"
              style={
                signup
                  ? { background: landingTheme.gradients.button }
                  : { backgroundColor: landingTheme.colors.navy }
              }
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Please wait
                </span>
              ) : step === 'code' ? (
                signup ? (
                  'Create account'
                ) : (
                  'Sign in'
                )
              ) : (
                'Email me a code'
              )}
            </Button>

            {google && step === 'email' && (
              <>
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />
                  or
                  <span className="h-px flex-1 bg-border" />
                </div>
                <GoogleButton href={googleHref} />
              </>
            )}
          </form>
        </CardContent>

        <CardFooter
          className={cn(
            'flex flex-col gap-2 border-t py-3',
            signup ? 'border-teal-100/80 bg-teal-50/20' : 'border-border/60',
          )}
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-full text-xs text-muted-foreground"
            onClick={() => switchMode(signup ? 'login' : 'signup')}
          >
            {signup ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
          </Button>
          <TryDemoButton />
        </CardFooter>
      </Card>
    </div>
  );
};

export default SignInPage;
