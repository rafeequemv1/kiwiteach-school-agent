import type { Permission } from '@kiwiteach/shared';
import type * as z from 'zod';
import type { ReadOutcome, ToolEnv } from '../ai/tools/types';

/** A tool offered to outside apps: one of the School Agent's read tools, or one made for them. */
export interface McpTool<A extends z.ZodType = z.ZodType> {
  name: string;
  description: string;
  parameters: { type: 'object'; properties: Record<string, unknown>; required?: string[] };
  args: A;
  permission: Permission;
  /** False when it adds something to the school; the app then asks the person first. */
  readOnly: boolean;
  run(t: ToolEnv, args: z.infer<A>): Promise<ReadOutcome>;
}

/** Keeps the argument type through to run(). */
export const mcpTool = <A extends z.ZodType>(t: McpTool<A>) => t as unknown as McpTool;
