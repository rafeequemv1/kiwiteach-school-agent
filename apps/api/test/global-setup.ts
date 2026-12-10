import { exportJWK, generateKeyPair } from 'jose';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    googleJwks: string;
    googlePrivateJwk: string;
  }
}

/**
 * A signing key made fresh for each run, standing in for Google's, so no
 * private key is ever committed. The Worker gets the public half as
 * GOOGLE_JWKS_JSON; tests sign ID tokens with the private half.
 */
export default async function setup(project: TestProject) {
  const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
  const header = { kid: 'test-google-key', alg: 'RS256' };
  project.provide(
    'googleJwks',
    JSON.stringify({ keys: [{ ...(await exportJWK(publicKey)), ...header, use: 'sig' }] }),
  );
  project.provide(
    'googlePrivateJwk',
    JSON.stringify({ ...(await exportJWK(privateKey)), ...header }),
  );
}
