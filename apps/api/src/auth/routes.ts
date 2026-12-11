import {
  EmailStartBody,
  EmailVerifyBody,
  GOOGLE_CALLBACK_PATH,
  GOOGLE_SIGN_IN_PATH,
  GoogleOneTapBody,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { validate } from '../lib/validate';
import { limitEmail, rateLimitByIp } from '../middleware/rate-limit';
import { startDemo } from './demo';
import { sendCode, verifyCode } from './email-code';
import { finishGoogle, startGoogle } from './google';
import { finishOneTap, oneTapNonce } from './google-one-tap';
import { endSession } from './session';

/** A loose per-IP ceiling: a school lab signs in from one address. */
const ipCeiling = rateLimitByIp('AUTH_LIMITER');
const googleLimit = rateLimitByIp('GOOGLE_LIMITER');
// The One Tap nonce is asked for on every public page a signed-out visitor
// opens, so it uses the public budget, not the sign-in one.
const publicLimit = rateLimitByIp('PUBLIC_LIMITER');
const demoLimit = rateLimitByIp('DEMO_LIMITER');

/**
 * Sign-in routes. Public: email sign-in is limited per address (plus a loose
 * per-IP ceiling against floods), Google sign-in per IP address.
 */
export const authRoutes = new Hono<AppEnv>()
  .post(routes.emailStart.path, ipCeiling, validate('json', EmailStartBody), async (c) => {
    const { email } = c.req.valid('json');
    await limitEmail(c, 'EMAIL_START_LIMITER', email);
    await sendCode(c, email);
    return c.json(routes.emailStart.response.parse({ sent: true }), 202);
  })
  .post(routes.emailVerify.path, ipCeiling, validate('json', EmailVerifyBody), async (c) => {
    const { email, code } = c.req.valid('json');
    // Guessing is also capped per code in the database (email-code.ts).
    await limitEmail(c, 'EMAIL_VERIFY_LIMITER', email);
    const userId = await verifyCode(c, email, code);
    return c.json(routes.emailVerify.response.parse({ user: { id: userId, email } }));
  })
  .get(routes.signInMethods.path, (c) => {
    const google = c.var.config.google;
    return c.json(
      routes.signInMethods.response.parse({
        google: google !== null,
        googleClientId: google?.clientId ?? null,
      }),
    );
  })
  .post(routes.signOut.path, async (c) => {
    await endSession(c);
    return c.json(routes.signOut.response.parse({ ok: true }));
  })
  .get(GOOGLE_SIGN_IN_PATH, googleLimit, startGoogle)
  .get(GOOGLE_CALLBACK_PATH, googleLimit, finishGoogle)
  .get(routes.googleOneTapNonce.path, publicLimit, async (c) => {
    c.header('Cache-Control', 'no-store');
    const nonce = await oneTapNonce(c);
    return c.json(routes.googleOneTapNonce.response.parse({ nonce }));
  })
  .post(routes.googleOneTap.path, googleLimit, validate('json', GoogleOneTapBody), async (c) => {
    const body = c.req.valid('json');
    const redirect = await finishOneTap(c, body.credential, body.return);
    return c.json(routes.googleOneTap.response.parse({ redirect }));
  })
  // "Try a demo": a throwaway account and sample school for 24 hours (decision 0018).
  .post(routes.startDemo.path, demoLimit, async (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json(routes.startDemo.response.parse(await startDemo(c)), 201);
  });
