import { app } from './app';
import { deleteExpiredSignIns } from './auth/cleanup';
import type { Bindings } from './env';
import { errorFields, log } from './log';

export default {
  fetch: app.fetch,
  /** Daily housekeeping (cron in wrangler.jsonc). */
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      deleteExpiredSignIns(env.DB).catch((err: unknown) => {
        log('error', 'cleanup_failed', errorFields(err));
        throw err;
      }),
    );
  },
} satisfies ExportedHandler<Bindings>;
