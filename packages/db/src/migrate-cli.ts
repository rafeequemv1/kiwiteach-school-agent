import { migrate, setWorkerPassword } from './migrate';

const adminUrl = process.env.DATABASE_ADMIN_URL;
if (!adminUrl) {
  console.error('Set DATABASE_ADMIN_URL to a direct (not pooled) admin connection string.');
  process.exit(1);
}

const applied = await migrate(adminUrl);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Already up to date.');

const workerPassword = process.env.KT_WORKER_PASSWORD;
if (workerPassword) {
  await setWorkerPassword(adminUrl, workerPassword);
  console.log('kt_worker can now log in.');
}
