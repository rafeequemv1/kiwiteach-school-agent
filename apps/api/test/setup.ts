import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { installBankFixture } from './bank-fixture';

await applyD1Migrations(env.DB, env.MIGRATIONS);
await installBankFixture(env.DB);
