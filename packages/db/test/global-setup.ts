import type { TestProject } from 'vitest/node';
import { createTestDatabase } from './helpers';

declare module 'vitest' {
  export interface ProvidedContext {
    adminUrl: string;
    workerUrl: string;
  }
}

/** Migrates one database for the whole run; role setup is cluster-wide, so do it once. */
export default async function setup(project: TestProject) {
  const db = await createTestDatabase();
  project.provide('adminUrl', db.adminUrl);
  project.provide('workerUrl', db.workerUrl);
  return () => db.drop();
}
