import { DEFAULT_PLATFORM_BRANDING, type PlatformBranding } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type * as z from 'zod';
import type { AppEnv } from '../env';
import { asVisitor } from '../lib/tenant';
import { cached, forget } from './cache';

type Branding = z.infer<typeof PlatformBranding>;

const KEY = 'platform-branding';
const TTL_MS = 60_000;

/** The logo's version for cache-busting URLs: the random tail of its key. */
export const logoVersionOf = (key: string | null) => (key ? (key.split('/').pop() ?? key) : null);

/** KiwiTeach's branding as the app and emails use it, with the built-in values as defaults. */
export function platformBranding(
  c: Context<AppEnv>,
): Promise<Branding & { logoKey: string | null }> {
  return cached(KEY, TTL_MS, () =>
    asVisitor(c, async (db) => {
      const row = await db.query
        .selectFrom('platform_branding')
        .selectAll()
        .where('id', '=', 'default')
        .executeTakeFirst();
      const d = DEFAULT_PLATFORM_BRANDING;
      return {
        name: row?.product_name ?? d.name,
        tagline: row ? row.tagline : d.tagline,
        supportEmail: row ? row.support_email : d.supportEmail,
        primaryColor: row?.primary_color ?? d.primaryColor,
        accentColor: row?.accent_color ?? d.accentColor,
        logoVersion: logoVersionOf(row?.logo_key ?? null),
        logoKey: row?.logo_key ?? null,
      };
    }),
  );
}

export const forgetBranding = () => forget(KEY);

/** The name and support address for emails; the built-in ones if the read fails. */
export async function mailBrand(c: Context<AppEnv>) {
  try {
    const { name, supportEmail } = await platformBranding(c);
    return { name, supportEmail };
  } catch {
    return {
      name: DEFAULT_PLATFORM_BRANDING.name,
      supportEmail: DEFAULT_PLATFORM_BRANDING.supportEmail,
    };
  }
}
