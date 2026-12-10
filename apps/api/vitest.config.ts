import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import { TEST_SUPABASE_URL } from './test/constants';

// Tests run inside workerd with the real wrangler.jsonc, against a real
// Postgres reached through Miniflare's Hyperdrive emulation.
export default defineConfig({
  plugins: [
    cloudflareTest(({ inject }) => ({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          APP_ENV: 'test',
          SUPABASE_URL: TEST_SUPABASE_URL,
          AUTH_JWKS_JSON: inject('jwksJson'),
        },
        hyperdrives: { HYPERDRIVE: inject('workerUrl') },
      },
    })),
  ],
  test: {
    globalSetup: ['./test/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
