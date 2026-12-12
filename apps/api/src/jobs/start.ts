import type { Bindings } from '../env';
import type { RunnerState } from './runner';
import type { Task } from './steps';

/** The background job object for `name` (gen:<job id>, embed.<source>, quality.<chapter id>). */
const runner = (env: Bindings, name: string) => env.JOB_RUNNER.getByName(name);

/** Starts the job, or returns the run already going under that name. */
export function startRunner(env: Bindings, name: string, task: Task): Promise<RunnerState> {
  return runner(env, name).start(name, task);
}

/** Starts the job unless it is running already (its alarm set). */
export function ensureRunner(env: Bindings, name: string, task: Task): Promise<void> {
  return runner(env, name).ensure(name, task);
}

export function runnerStatus(env: Bindings, name: string): Promise<RunnerState | null> {
  return runner(env, name).status();
}

export function cancelRunner(env: Bindings, name: string): Promise<RunnerState | null> {
  return runner(env, name).cancel();
}
