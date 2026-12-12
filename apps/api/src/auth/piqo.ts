import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import type { AppEnv } from '../env';

/**
 * Piqo signup attribution. piqo.js, loaded on the site and the app, keeps the
 * visitor's id in a first-party `piqo_visitor` cookie on our domain, so the
 * browser sends it with the sign-in request itself; the old app read the same
 * cookie in the browser and put it in the new Supabase user's metadata as
 * `piqo_visitor_id`. Only an id-shaped value is kept; anything else is dropped.
 */
export const PIQO_COOKIE = 'piqo_visitor';
const ID_SHAPE = /^[A-Za-z0-9._:-]{1,128}$/;

export function cleanPiqoVisitorId(value: string | null | undefined): string | null {
  if (!value) return null;
  let text = value.trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    // Keep the raw value; the shape check decides.
  }
  return ID_SHAPE.test(text) ? text : null;
}

/** The Piqo visitor id this request carries, if any. */
export function piqoVisitorId(c: Context<AppEnv>): string | null {
  return cleanPiqoVisitorId(getCookie(c, PIQO_COOKIE));
}
