import * as z from 'zod';
import { ChartSpec } from './ai-outputs';

/**
 * The AI chat as an agent (decision 0015): the tools the model may call, the
 * steps and approval cards an answer shows, and approving a card.
 */

/** Tools that only read the school's data. */
export const READ_TOOLS = [
  'list_chapters',
  'search_questions',
  'list_class_tests',
  'get_class_test',
  'list_online_exams',
  'exam_calendar',
  'list_classes',
  'list_students',
  'class_summary',
  'student_summary',
  'topic_accuracy',
  /** Analytics: each returns a dataset make_chart can plot. */
  'exam_results_over_time',
  'class_averages',
  'student_performance',
  'subject_accuracy',
  'score_distribution',
  'question_bank_stats',
  'exam_participation',
  'ai_usage_stats',
  'make_chart',
] as const;
/** Tools that change something: they run only after the teacher approves a card. */
export const WRITE_TOOLS = [
  'create_class_test',
  'publish_online_exam',
  'schedule_class_test',
  /** A tool on one of the teacher's MCP servers (the model sees each by its own name). */
  'mcp_call',
] as const;
export const AgentToolName = z.enum([...READ_TOOLS, ...WRITE_TOOLS]);
export type AgentToolName = z.infer<typeof AgentToolName>;
export const WriteToolName = z.enum(WRITE_TOOLS);
export type WriteToolName = z.infer<typeof WriteToolName>;

/** One tool call in an answer, shown as a row in the assistant's bubble. */
export const ToolStep = z.object({
  id: z.string().max(40),
  name: AgentToolName,
  ok: z.boolean(),
  /** Rows the tool found, when it lists something. */
  count: z.number().int().nullable(),
  /** What it looked at: a chapter, class or test name. */
  detail: z.string().max(120).nullable(),
});
export type ToolStep = z.infer<typeof ToolStep>;

/** A change the assistant proposes; it runs only when the teacher approves it. */
export const ApprovalCard = z.object({
  /** Signed: binds the teacher, school, chat, tool, arguments and expiry. */
  token: z.string().max(4000),
  /** Fixed by the chat turn, tool and arguments: an approved card runs once. */
  key: z.string().length(64),
  tool: WriteToolName,
  name: z.string().max(200),
  /** create_class_test: the chapters and how many questions from each. */
  chapters: z.array(z.object({ name: z.string(), count: z.number().int() })).max(20),
  /** create_class_test: percentages of Easy, Medium and Hard, if asked for. */
  mix: z.object({ easy: z.number(), medium: z.number(), hard: z.number() }).nullable(),
  /** publish_online_exam: the classes that see it, and its window (unix seconds). */
  classes: z.array(z.string()).max(30),
  opensAt: z.number().nullable(),
  closesAt: z.number().nullable(),
  durationMinutes: z.number().nullable(),
  /** schedule_class_test: the day the test is written (YYYY-MM-DD). */
  scheduledOn: z.string().max(10).nullish(),
  /** mcp_call: the server, the tool and its arguments as JSON (shortened). */
  mcp: z
    .object({ server: z.string().max(60), tool: z.string().max(64), input: z.string().max(1000) })
    .nullish(),
  expiresAt: z.number(),
});
export type ApprovalCard = z.infer<typeof ApprovalCard>;

/** What an approved card made. */
export const MadeResult = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('class_test'),
    testId: z.string(),
    name: z.string(),
    questionCount: z.number(),
  }),
  z.object({
    kind: z.literal('online_exam'),
    examId: z.string(),
    name: z.string(),
    code: z.string(),
    opensAt: z.number(),
    closesAt: z.number(),
  }),
  z.object({
    kind: z.literal('scheduled_test'),
    testId: z.string(),
    name: z.string(),
    scheduledOn: z.string(),
  }),
  /** What an approved MCP tool call sent back (text, shortened). */
  z.object({
    kind: z.literal('mcp_result'),
    server: z.string(),
    tool: z.string(),
    text: z.string(),
    isError: z.boolean(),
  }),
]);
export type MadeResult = z.infer<typeof MadeResult>;

/** Saved with an answer: its tool steps and approval cards. */
export const MessageMeta = z.object({
  steps: z.array(ToolStep).max(24).default([]),
  approvals: z.array(ApprovalCard).max(6).default([]),
  /** Charts drawn by make_chart from the school's data. */
  charts: z.array(ChartSpec).max(3).default([]),
});
export type MessageMeta = z.infer<typeof MessageMeta>;

/** Stream events the agent adds to ChatEvent (see ai-chat.ts). */
export const AgentEvents = [
  /** What the assistant is doing now, for the status line. */
  z.object({
    type: z.literal('status'),
    stage: z.enum(['thinking', 'tool', 'writing']),
    tool: AgentToolName.nullable(),
  }),
  /** A tool step began (running) or ended; the same id updates the row. */
  z.object({ type: z.literal('step'), step: ToolStep, running: z.boolean() }),
  z.object({ type: z.literal('approval'), approval: ApprovalCard }),
  z.object({ type: z.literal('chart'), chart: ChartSpec }),
] as const;

export const ApproveBody = z.strictObject({ token: z.string().min(1).max(4000) });
export const ApproveResponse = z.object({ result: MadeResult });
/** Approved cards in a chat, so they show as done after a reload. */
export const ApprovedCard = z.object({ key: z.string(), result: MadeResult.nullable() });
