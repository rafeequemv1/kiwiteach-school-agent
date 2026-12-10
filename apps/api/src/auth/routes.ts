import {
  EmailStartBody,
  EmailVerifyBody,
  GOOGLE_CALLBACK_PATH,
  GOOGLE_SIGN_IN_PATH,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { validate } from '../lib/validate';
import { rateLimitByIp } from '../middleware/rate-limit';
import { sendCode, verifyCode } from './email-code';
import { finishGoogle, startGoogle } from './google';
import { endSession } from './session';

const authLimit = rateLimitByIp('AUTH_LIMITER');

/** Sign-in routes. Public, so each is limited per IP address. */
export const authRoutes = new Hono<AppEnv>()
  .post(routes.emailStart.path, authLimit, validate('json', EmailStartBody), async (c) => {
    await sendCode(c, c.req.valid('json').email);
    return c.json(routes.emailStart.response.parse({ sent: true }), 202);
  })
  .post(routes.emailVerify.path, authLimit, validate('json', EmailVerifyBody), async (c) => {
    const { email, code } = c.req.valid('json');
    const userId = await verifyCode(c, email, code);
    return c.json(
      routes.emailVerify.response.parse({ user: { id: userId, email, displayName: null } }),
    );
  })
  .get(routes.signInMethods.path, (c) =>
    c.json(routes.signInMethods.response.parse({ google: c.var.config.google !== null })),
  )
  .post(routes.signOut.path, async (c) => {
    await endSession(c);
    return c.json(routes.signOut.response.parse({ ok: true }));
  })
  .get(GOOGLE_SIGN_IN_PATH, authLimit, startGoogle)
  .get(GOOGLE_CALLBACK_PATH, authLimit, finishGoogle);
