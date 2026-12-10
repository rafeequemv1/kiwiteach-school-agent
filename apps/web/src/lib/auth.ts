import { GoTrueClient } from '@supabase/auth-js';
import { config } from './config';

let client: GoTrueClient | undefined;

/**
 * Supabase Auth only: sign-in, sessions and token refresh. All data goes
 * through our API, which checks every request; the database is not reachable
 * from the browser. (The auth-only client is a fraction of supabase-js's size.)
 */
export function auth(): GoTrueClient {
  if (!config) throw new Error('Supabase is not configured');
  client ??= new GoTrueClient({
    url: `${config.supabaseUrl}/auth/v1`,
    headers: { apikey: config.supabaseKey },
    storageKey: 'kiwiteach-auth',
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  });
  return client;
}
