import * as z from 'zod';

const Config = z.object({
  VITE_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
});

/** Build-time settings; null when they are missing, so the app can explain instead of crashing. */
export const config = (() => {
  const parsed = Config.safeParse(import.meta.env);
  if (!parsed.success) return null;
  return {
    supabaseUrl: parsed.data.VITE_SUPABASE_URL,
    supabaseKey: parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
})();
