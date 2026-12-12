import { createAuthDb } from '@kiwiteach/db';

/**
 * The user with this (verified) email, created on first sign-in. A display
 * name fills an empty one but never replaces a name the user already has.
 * The Piqo visitor id (auth/piqo.ts) is kept only when the account is new:
 * it attributes the signup, not later sign-ins.
 */
export async function userForEmail(
  d1: D1Database,
  email: string,
  displayName: string | null = null,
  piqoVisitorId: string | null = null,
): Promise<string> {
  const db = createAuthDb(d1);
  const q = db.query;
  const insert = q
    .insertInto('users')
    .values({
      id: crypto.randomUUID(),
      email,
      display_name: displayName,
      piqo_visitor_id: piqoVisitorId,
    })
    .onConflict((oc) => oc.column('email').doNothing());
  const fillName = q
    .updateTable('users')
    .set({ display_name: displayName, updated_at: Math.floor(Date.now() / 1000) })
    .where('email', '=', email)
    .where('display_name', 'is', null);
  const select = q.selectFrom('users').select('id').where('email', '=', email);
  const results = await db.batch(displayName ? [insert, fillName, select] : [insert, select]);
  const found = results.at(-1);
  const id = (found?.[0] as { id?: string } | undefined)?.id;
  if (!id) throw new Error('userForEmail: no user row after upsert');
  return id;
}

/** The user signed in with this Google account, linked by verified email on first use. */
export async function userForGoogle(
  d1: D1Database,
  subject: string,
  email: string,
  displayName: string | null,
  piqoVisitorId: string | null = null,
): Promise<string> {
  const q = createAuthDb(d1).query;
  const linked = await q
    .selectFrom('user_identities')
    .select('user_id')
    .where('provider', '=', 'google')
    .where('subject', '=', subject)
    .executeTakeFirst();
  if (linked) return linked.user_id;
  const userId = await userForEmail(d1, email, displayName, piqoVisitorId);
  await q
    .insertInto('user_identities')
    .values({ provider: 'google', subject, user_id: userId })
    .onConflict((oc) => oc.doNothing())
    .execute();
  return userId;
}
