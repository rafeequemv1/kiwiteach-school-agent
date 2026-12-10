// One-command local database: creates kiwiteach_dev if needed, applies
// migrations and lets kt_worker log in with the development password.
import pg from 'pg';
import { migrate, setWorkerPassword } from './migrate';

const server = process.env.DEV_DATABASE_SERVER ?? 'postgres://postgres:postgres@localhost:54329';
const name = 'kiwiteach_dev';
const workerPassword = process.env.KT_WORKER_PASSWORD ?? 'kt_worker_dev_pw';

const admin = new pg.Client({ connectionString: `${server}/postgres` });
await admin.connect();
try {
  const { rowCount } = await admin.query('select 1 from pg_database where datname = $1', [name]);
  if (!rowCount) {
    await admin.query(`create database ${name}`);
    console.log(`Created ${name}.`);
  }
} finally {
  await admin.end();
}

const applied = await migrate(`${server}/${name}`);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Migrations already up to date.');
await setWorkerPassword(`${server}/${name}`, workerPassword);
console.log(`Ready: ${name}. The API's wrangler.jsonc already points at it.`);
