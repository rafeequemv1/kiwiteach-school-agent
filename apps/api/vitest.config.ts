import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
import { TEST_GOOGLE_CLIENT_ID, TEST_ORIGIN } from './test/constants';

// Tests run inside workerd with the real wrangler.jsonc and a local D1
// database, migrated fresh for each test file.
export default defineConfig(async () => {
  const migrations = await readD1Migrations('../../packages/db/migrations');
  return {
    plugins: [
      cloudflareTest(({ inject }) => ({
        wrangler: { configPath: './wrangler.jsonc' },
        // Workers AI exists only remotely; tests use the fake model (AI_FAKE).
        remoteBindings: false,
        miniflare: {
          bindings: {
            APP_ENV: 'test',
            AI_FAKE: '1',
            APP_URL: TEST_ORIGIN,
            AUTH_SECRET: 'test-only-secret-that-is-at-least-32-chars',
            GOOGLE_CLIENT_ID: TEST_GOOGLE_CLIENT_ID,
            GOOGLE_CLIENT_SECRET: 'test-google-secret',
            GOOGLE_JWKS_JSON: inject('googleJwks'),
            MIGRATIONS: migrations,
          },
        },
      })),
    ],
    test: {
      globalSetup: ['./test/global-setup.ts'],
      setupFiles: ['./test/setup.ts'],
    },
  };
});
