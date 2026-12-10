import { createTestDatabase, type Seed, seedSchools } from '@kiwiteach/db/testing';
import { exportJWK, generateKeyPair } from 'jose';
import type { TestProject } from 'vitest/node';
import { TEST_KEY_ID } from './constants';

declare module 'vitest' {
  export interface ProvidedContext {
    workerUrl: string;
    jwksJson: string;
    privateJwk: string;
    seed: Seed;
  }
}

/**
 * One migrated, seeded database for the run, and a signing key made fresh for
 * it, so no private key is ever committed. The Worker gets the public half as
 * AUTH_JWKS_JSON; the tests sign tokens with the private half.
 */
export default async function setup(project: TestProject) {
  const db = await createTestDatabase();
  const seed = await seedSchools(db.adminUrl);
  const { publicKey, privateKey } = await generateKeyPair('ES256', { extractable: true });
  const header = { kid: TEST_KEY_ID, alg: 'ES256' };
  const jwks = { keys: [{ ...(await exportJWK(publicKey)), ...header, use: 'sig' }] };

  project.provide('workerUrl', db.workerUrl);
  project.provide('jwksJson', JSON.stringify(jwks));
  project.provide('privateJwk', JSON.stringify({ ...(await exportJWK(privateKey)), ...header }));
  project.provide('seed', seed);
  return () => db.drop();
}
