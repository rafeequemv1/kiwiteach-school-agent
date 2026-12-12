import { createAuthDb } from '@kiwiteach/db';
import { SIGN_IN_CODE_LENGTH } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { mailBrand } from '../platform/branding';
import { hmacHex, nowSeconds, randomDigits, timingSafeEqual } from './crypto';
import { sendSignInCode } from './mailer';
import { piqoVisitorId } from './piqo';
import { startSession } from './session';
import { userForEmail } from './users';

/**
 * Email sign-in codes. A code lasts 10 minutes and allows 5 guesses; a new
 * one can be sent every 30 seconds, at most 10 a day per address. With 6
 * digits that leaves an attacker about 50 guesses a day out of a million.
 */
export const CODE_SECONDS = 10 * 60;
const RESEND_AFTER_SECONDS = 30;
const MAX_SENDS_PER_DAY = 10;
export const MAX_ATTEMPTS = 5;

type Ctx = Context<AppEnv>;

const codeHash = (secret: string, email: string, code: string) =>
  hmacHex(secret, `sign-in-code:${email}:${code}`);

const today = () => new Date().toISOString().slice(0, 10);

export async function sendCode(c: Ctx, email: string): Promise<void> {
  const { authSecret, emailFrom } = c.var.config;
  const code = randomDigits(SIGN_IN_CODE_LENGTH);
  const hash = await codeHash(authSecret, email, code);
  const now = nowSeconds();
  const day = today();
  // One statement: either a fresh row, or the old one replaced if the cooldown
  // has passed and today's sends are under the cap. Otherwise no row comes back.
  const written = await createAuthDb(c.env.DB)
    .query.insertInto('email_codes')
    .values({
      email,
      code_hash: hash,
      expires_at: now + CODE_SECONDS,
      created_at: now,
      send_day: day,
    })
    .onConflict((oc) =>
      oc
        .column('email')
        .doUpdateSet((eb) => ({
          code_hash: hash,
          attempts: 0,
          expires_at: now + CODE_SECONDS,
          created_at: now,
          sends: eb
            .case()
            .when('email_codes.send_day', '=', day)
            .then(eb('email_codes.sends', '+', 1))
            .else(1)
            .end(),
          send_day: day,
        }))
        .where('email_codes.created_at', '<=', now - RESEND_AFTER_SECONDS)
        .where((eb) =>
          eb.or([
            eb('email_codes.send_day', '!=', day),
            eb('email_codes.sends', '<', MAX_SENDS_PER_DAY),
          ]),
        ),
    )
    .returning('email')
    .executeTakeFirst();
  if (!written) {
    c.header('Retry-After', String(RESEND_AFTER_SECONDS));
    throw new ApiError(
      429,
      'code_rate_limited',
      'Please wait a little before asking for another code.',
    );
  }
  try {
    await sendSignInCode(c.env, emailFrom, email, code, await mailBrand(c));
  } catch (err) {
    await createAuthDb(c.env.DB)
      .query.updateTable('email_codes')
      .set({ expires_at: 0, created_at: 0 })
      .where('email', '=', email)
      .where('code_hash', '=', hash)
      .execute();
    throw new ApiError(503, 'email_unavailable', 'We could not send the email. Please try again.', {
      cause: err,
    });
  }
}

const invalid = () =>
  new ApiError(400, 'code_invalid', 'That code is wrong or has expired. Ask for a new one.');

/** Checks the code, consumes it, and signs the user in. Returns the user id. */
export async function verifyCode(c: Ctx, email: string, code: string): Promise<string> {
  const db = createAuthDb(c.env.DB).query;
  const now = nowSeconds();
  // Count the attempt before comparing, so parallel guesses cannot exceed the limit.
  const row = await db
    .updateTable('email_codes')
    .set((eb) => ({ attempts: eb('attempts', '+', 1) }))
    .where('email', '=', email)
    .where('attempts', '<', MAX_ATTEMPTS)
    .where('expires_at', '>', now)
    .returning('code_hash')
    .executeTakeFirst();
  if (!row) throw invalid();
  const hash = await codeHash(c.var.config.authSecret, email, code);
  if (!timingSafeEqual(hash, row.code_hash)) throw invalid();
  // Consume it; if two correct guesses race, only one wins.
  const used = await db
    .updateTable('email_codes')
    .set({ expires_at: 0 })
    .where('email', '=', email)
    .where('code_hash', '=', hash)
    .where('expires_at', '>', now)
    .executeTakeFirst();
  if (used.numUpdatedRows === 0n) throw invalid();
  const userId = await userForEmail(c.env.DB, email, null, piqoVisitorId(c));
  await startSession(c, userId);
  return userId;
}
