import * as z from 'zod';
import { MessageFile } from './ai-files';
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
  /** One online exam with a results summary, and its per-student scores. */
  'get_online_exam',
  'exam_results',
  /** Study materials (notes, files, links) for a chapter. */
  'list_study_materials',
  /** Multiple-choice questions written from a file attached in the chat, kept as a draft. */
  'draft_questions_from_file',
  /** New questions written from chapters' text (and optionally bank ones), kept as a draft. */
  'draft_questions_from_chapters',
  /** Class test folders; a printed test's OMR results; tests by topic; chapter passages to cite. */
  'list_test_folders',
  'paper_results',
  'exams_by_topic',
  'cite_chapter',
] as const;
/** Tools that change something: they run only after the teacher approves a card. */
export const WRITE_TOOLS = [
  'create_class_test',
  'publish_online_exam',
  'schedule_class_test',
  /** Taking a class test off the calendar. */
  'unschedule_class_test',
  /** Renaming a class test, changing its questions or its difficulty mix. */
  'edit_class_test',
  'delete_class_test',
  /** Moving an online exam's window, cancelling (deleting) it, releasing or holding results. */
  'reschedule_online_exam',
  'cancel_online_exam',
  'set_exam_results',
  /** Classes and the roster. */
  'create_class',
  'add_students',
  /** Reporting a bank question (wrong answer, out of syllabus...). */
  'report_question',
  /** A tool on one of the teacher's MCP servers (the model sees each by its own name). */
  'mcp_call',
  /** Saving drafted questions as the school's own questions and a class test. */
  'save_questions_as_test',
  /** Class test folders, copies, status, classes and question order. */
  'create_test_folder',
  'move_tests_to_folder',
  'duplicate_class_test',
  'set_test_status',
  'assign_test_classes',
  'reorder_test_questions',
  /** Saving a note to the teacher's AI memory ("remember this"). */
  'remember_note',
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
  /** Why a failed step failed: an error code, shown as a short reason. */
  error: z.string().max(60).nullish(),
});
export type ToolStep = z.infer<typeof ToolStep>;

/** What a running tool step asked for: how many (questions, students) and what (a topic, a name). */
export const StepHint = z.object({
  count: z.number().int().nullable(),
  detail: z.string().max(120).nullable(),
});
export type StepHint = z.infer<typeof StepHint>;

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
  /** Changes that are not about a test's questions: what the card says, per tool. */
  change: z
    .object({
      /** edit_class_test: the new name. */
      rename: z.string().max(200).nullish(),
      /** edit_class_test: question numbers to remove or replace (1-based). */
      remove: z.array(z.number().int()).max(100).nullish(),
      replace: z.array(z.number().int()).max(100).nullish(),
      /** schedule / unschedule: the day it was on before (YYYY-MM-DD). */
      fromDay: z.string().max(10).nullish(),
      /** add_students: names of new students, and of roster students moved into the class. */
      added: z.array(z.string().max(120)).max(60).nullish(),
      moved: z.array(z.string().max(120)).max(60).nullish(),
      /** set_exam_results: release results now, or hold them until the exam closes. */
      results: z.enum(['on_submit', 'after_close']).nullish(),
      /** report_question: the reason and the start of the question. */
      reason: z.string().max(40).nullish(),
      question: z.string().max(160).nullish(),
      /** reschedule_online_exam / cancel_online_exam: students who already started. */
      started: z.number().int().nullish(),
      /** create_test_folder / move_tests_to_folder / duplicate_class_test: the folder (null: the top). */
      folder: z.string().max(200).nullish(),
      /** move_tests_to_folder: the tests moved. */
      tests: z.array(z.string().max(200)).max(50).nullish(),
      /** set_test_status: the new status. */
      status: z.string().max(20).nullish(),
      /** reorder_test_questions: the new order, as the old question numbers. */
      order: z.array(z.number().int()).max(300).nullish(),
      /** remember_note: the note saved to the teacher's AI memory. */
      note: z.string().max(300).nullish(),
    })
    .nullish(),
  /** save_questions_as_test: the draft to save; the Paper panel shows its questions. */
  draftId: z.string().max(40).nullish(),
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
    /** How many questions fewer than asked for, when the bank ran short. */
    short: z.number().optional(),
    /** Only unused questions were picked. */
    fresh: z.boolean().optional(),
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
  /** Any other approved change: what changed, for a short line and a link to the right page. */
  z.object({
    kind: z.literal('change'),
    tool: WriteToolName,
    name: z.string(),
    /** Questions, students… depending on the tool. */
    count: z.number().nullable(),
    /** A new day (YYYY-MM-DD) or time (unix seconds), when the change has one. */
    day: z.string().nullable(),
    at: z.number().nullable(),
    /** The test, exam or class it changed, to open (null once deleted). */
    id: z.string().nullable(),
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
  /** On a question: the files attached to it. */
  files: z.array(MessageFile).max(3).default([]),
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
  /**
   * A tool step began (running). `hint` is what the call asked for, for a
   * label like "Picking 10 questions". Older servers also sent running: false
   * when a step ended; step_done does that now.
   */
  z.object({
    type: z.literal('step'),
    step: ToolStep,
    running: z.boolean(),
    hint: StepHint.nullish(),
  }),
  /** A tool step ended: ok or failed, with what it found (count, detail). */
  z.object({ type: z.literal('step_done'), step: ToolStep }),
  /**
   * The text streamed so far was the start of a tool call the model wrote as
   * text, not the answer: clear it. The steps and the answer follow.
   */
  z.object({ type: z.literal('reset') }),
  z.object({ type: z.literal('approval'), approval: ApprovalCard }),
  z.object({ type: z.literal('chart'), chart: ChartSpec }),
] as const;

export const ApproveBody = z.strictObject({ token: z.string().min(1).max(4000) });
export const ApproveResponse = z.object({ result: MadeResult });
/** Approved cards in a chat, so they show as done after a reload. */
export const ApprovedCard = z.object({ key: z.string(), result: MadeResult.nullable() });
