import { app } from './app';

// Static files are served by Workers Assets without running this code;
// wrangler.jsonc routes only /api/* here.
export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
