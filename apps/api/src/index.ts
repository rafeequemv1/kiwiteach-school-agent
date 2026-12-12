import { app } from './app';
import { deleteExpiredSignIns } from './auth/cleanup';
import { deleteExpiredDemos } from './auth/demo';
import type { Bindings } from './env';
import { errorFields, log } from './log';

export { ExamAttempt } from './exams/attempt';
export { JobRunner } from './jobs/runner';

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
    ctx.waitUntil(
      deleteExpiredDemos(env).catch((err: unknown) => {
        log('error', 'demo_cleanup_failed', errorFields(err));
        throw err;
      }),
    );
  },
} satisfies ExportedHandler<Bindings>;
