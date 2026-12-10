import type { Tx } from '@kiwiteach/db';
import { sql } from 'kysely';
import type { AuthUser } from '../env';

export interface Profile {
  email: string | null;
  displayName: string | null;
}

/**
 * Creates the user's profile on first sight and returns it, in one statement.
 * The sign-in email is kept in step with the token; a display name from the
 * token fills an empty one but never overwrites one set in the app. An
 * unchanged profile is read, not rewritten.
 */
export async function ensureProfile(tx: Tx, user: AuthUser): Promise<Profile> {
  const { rows } = await sql<{ email: string | null; display_name: string | null }>`
    with written as (
      insert into app.profiles as p (id, email, display_name)
      values (${user.id}::uuid, ${user.email}, ${user.displayName})
      on conflict (id) do update
        set email = coalesce(excluded.email, p.email),
            display_name = coalesce(p.display_name, excluded.display_name)
        where p.email is distinct from coalesce(excluded.email, p.email)
           or (p.display_name is null and excluded.display_name is not null)
      returning p.email, p.display_name
    )
    select email, display_name from written
    union all
    select email, display_name from app.profiles
    where id = ${user.id}::uuid and not exists (select 1 from written)
  `.execute(tx);
  const row = rows[0];
  if (!row) throw new Error('ensureProfile: no profile row after upsert');
  return { email: row.email, displayName: row.display_name };
}
