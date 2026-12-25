import type { TenantDb } from '@kiwiteach/db';
import type {
  AgentToolName,
  ApprovalCard,
  ChartSpec,
  MadeResult,
  Permission,
  WriteToolName,
} from '@kiwiteach/shared';
import type * as z from 'zod';
import type { Bindings } from '../../env';
import type { Dataset } from './stats-util';

/** What a tool runs with: the school, the teacher, and a database limited to both. */
export interface ToolEnv {
  db: TenantDb;
  env: Bindings;
  schoolId: string;
  userId: string;
  /** Datasets the analytics tools returned in this answer, for make_chart. */
  datasets?: Map<string, Dataset>;
  /** The teacher's switch in the chat: papers get only questions never used before. */
  freshOnly?: boolean;
  /** The request that approved a change, for audit lines a shared function writes. */
  requestId?: string;
}

/** A read tool's answer: data for the model, and a count and subject for the step row. */
export interface ReadOutcome {
  data: unknown;
  count?: number | null;
  detail?: string | null;
  /** A chart for the teacher (make_chart); shown with the answer and saved. */
  chart?: ChartSpec;
  /** Rows an analytics tool read, kept for make_chart in this answer. */
  dataset?: Dataset;
}

interface ToolBase<A extends z.ZodType> {
  name: AgentToolName;
  /** For the model: what the tool does and when to use it. */
  description: string;
  /** JSON Schema of the arguments, as the model sees it. */
  parameters: { type: 'object'; properties: Record<string, unknown>; required?: string[] };
  /** Checks and normalises the model's arguments. */
  args: A;
  /** The school permission it needs; checked by inSchool for every call. */
  permission: Permission;
}

export interface ReadTool<A extends z.ZodType = z.ZodType> extends ToolBase<A> {
  kind: 'read';
  run(t: ToolEnv, args: z.infer<A>): Promise<ReadOutcome>;
}

/** The card's fields that describe the change (the server adds token, key and expiry). */
export type CardFields = Omit<ApprovalCard, 'token' | 'key' | 'tool' | 'expiresAt'>;

export interface WriteTool<A extends z.ZodType = z.ZodType> extends ToolBase<A> {
  kind: 'write';
  name: WriteToolName;
  /**
   * Checks the arguments against the school's data and describes the change.
   * Returns the arguments with defaults filled in: those are what the
   * approval signs and what execute() gets.
   */
  propose(t: ToolEnv, args: z.infer<A>): Promise<{ card: CardFields; args: z.infer<A> }>;
  /** Makes the change, after the teacher approved it. */
  execute(t: ToolEnv, args: z.infer<A>): Promise<MadeResult>;
}

export type AgentTool = ReadTool | WriteTool;

/** Builders that keep each tool's argument type through to run(). */
export const readTool = <A extends z.ZodType>(t: ReadTool<A>) => t as unknown as ReadTool;
export const writeTool = <A extends z.ZodType>(t: WriteTool<A>) => t as unknown as WriteTool;

/** Unix seconds as Indian time, e.g. "Fri 12 Dec 2026, 10:00 IST". */
export function ist(seconds: number): string {
  const text = new Date(seconds * 1000).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${text} IST`;
}

/** The Indian calendar day of unix seconds, as YYYY-MM-DD. */
export const istDay = (seconds: number) =>
  new Date((seconds + 5.5 * 3600) * 1000).toISOString().slice(0, 10);

/** A question's text, short and plain, for the model. */
export function shortStem(text: string, max = 140): string {
  const plain = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
}

/** Per cent, rounded, or null when there is nothing to divide. */
export const percent = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : null;

/** A card with nothing but its name; each write tool fills in what it changes. */
export function blankCard(name: string, more: Partial<CardFields> = {}): CardFields {
  return {
    name: name.slice(0, 200),
    chapters: [],
    mix: null,
    classes: [],
    opensAt: null,
    closesAt: null,
    durationMinutes: null,
    ...more,
  };
}
