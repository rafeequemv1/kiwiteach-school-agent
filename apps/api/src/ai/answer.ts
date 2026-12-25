import type { TenantDb } from '@kiwiteach/db';
import type { ChatEvent, MessageMeta } from '@kiwiteach/shared';
import type { Context } from 'hono';
import type { AppEnv } from '../env';
import { errorFields, log } from '../log';
import { runAgentLoop } from './agent-loop';
import { settleSpend } from './budget';
import { type ChatModel, costMicros, estimateTokens, type Turn, type Usage } from './model';
import { keepOutputs } from './outputs';
import { maybeSummarise } from './summary';
import type { ToolSpec } from './tool-calls';
import type { McpOffer } from './tools/mcp-call';

/** Longest answer kept, in characters. */
export const MAX_ANSWER_CHARS = 30_000;
/** Longest streamed answer, in tokens; also what a plain answer reserves. */
export const MAX_ANSWER_TOKENS = 4000;
/** An answer still running after this long is cut off and kept as it is. */
const ANSWER_DEADLINE_MS = 120_000;

export interface Prepared {
  db: TenantDb;
  turns: Turn[];
  month: string;
  estimate: number;
  /** Offer tools (the agent loop) instead of streaming a plain answer. */
  agent: boolean;
  /** The teacher's enabled MCP tools, offered in the agent loop. */
  mcp?: McpOffer;
  /** Papers made in this answer use only questions never used before. */
  freshOnly: boolean;
  /** The tools this teacher's permissions allow (toolSpecsFor). */
  specs?: ToolSpec[];
  /** Recorded with the usage: the prompt version. */
  promptVersion: string;
  /** The model for the chat's rolling summary ('assist' in Admin). */
  summaryModel: ChatModel;
  event: Extract<ChatEvent, { type: 'chat' }>;
}

interface Ids {
  schoolId: string;
  userId: string;
  chatId: string;
  requestId: string;
}

interface Outcome {
  text: string;
  usage: Usage | null;
  cost: number | null;
  stopped: boolean;
  failed: boolean;
  meta: MessageMeta | null;
  refused: { code: string; message: string } | null;
}

/** Streams a plain answer (no tools), as before the agent. */
async function streamPlain(
  { turns }: Prepared,
  model: ChatModel,
  send: (e: ChatEvent) => Promise<void>,
  gone: () => boolean,
  deadline: number,
): Promise<Outcome> {
  const out: Outcome = {
    text: '',
    usage: null,
    cost: null,
    stopped: false,
    failed: false,
    meta: null,
    refused: null,
  };
  try {
    const stream = model.stream(turns, MAX_ANSWER_TOKENS);
    for (;;) {
      const next = await stream.next();
      if (next.done) {
        out.usage = next.value;
        break;
      }
      out.text += next.value;
      await send({ type: 'delta', text: next.value });
      if (gone() || Date.now() > deadline || out.text.length > MAX_ANSWER_CHARS) {
        out.stopped = true;
        await stream.return(null);
        break;
      }
    }
  } catch (err) {
    out.failed = true;
    out.stopped = true;
    log('error', 'ai chat model failed', { ...errorFields(err), model: model.id });
  }
  return out;
}

/**
 * Writes the answer to the stream, then saves it, settles the spend, books
 * the usage and updates the chat's summary; whatever fails, the rest still
 * happens. Runs in waitUntil, so it finishes even if the teacher leaves.
 */
export async function answer(
  c: Context<AppEnv>,
  prepared: Prepared,
  model: ChatModel,
  writable: WritableStream<Uint8Array>,
  ids: Ids,
): Promise<void> {
  const { db, turns, month, estimate } = prepared;
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  let left = false;
  const send = async (e: ChatEvent) => {
    if (left) return;
    try {
      await writer.write(encoder.encode(`${JSON.stringify(e)}\n`));
    } catch {
      left = true; // The teacher stopped the answer or left.
    }
  };
  const gone = () => left;
  const platformLimitMicros = c.var.config.aiPlatformMonthlyLimitMicros;

  await send(prepared.event);
  const deadline = Date.now() + ANSWER_DEADLINE_MS;
  let out: Outcome;
  if (prepared.agent) {
    const loop = await runAgentLoop(
      turns,
      model,
      { db, month, firstEstimate: estimate, platformLimitMicros, requestId: ids.requestId },
      {
        c,
        db,
        schoolId: ids.schoolId,
        userId: ids.userId,
        chatId: ids.chatId,
        turnId: ids.requestId,
        freshOnly: prepared.freshOnly,
        ...(prepared.mcp && { mcp: prepared.mcp }),
        ...(prepared.specs && { specs: prepared.specs }),
      },
      { send, gone, deadline },
    );
    out = {
      text: loop.text,
      usage: loop.usage,
      cost: loop.cost,
      stopped: loop.stopped,
      failed: loop.failed,
      meta:
        loop.steps.length > 0 || loop.approvals.length > 0 || loop.charts.length > 0
          ? { steps: loop.steps, approvals: loop.approvals, charts: loop.charts, files: [] }
          : null,
      refused: loop.refused,
    };
  } else {
    out = await streamPlain(prepared, model, send, gone, deadline);
  }

  const used = out.usage ?? {
    inputTokens: estimateTokens(turns.map((t) => t.content).join('')),
    outputTokens: estimateTokens(out.text),
  };
  const nothing = !out.text && !out.meta;
  const cost = out.cost ?? (out.failed && !out.text ? 0 : costMicros(model.id, used));
  let messageId = 0;
  try {
    if (!nothing) {
      const row = await db.query
        .insertInto('ai_messages')
        .values({
          chat_id: ids.chatId,
          user_id: ids.userId,
          role: 'assistant',
          content: out.text.slice(0, MAX_ANSWER_CHARS),
          model: model.id,
          stopped: out.stopped ? 1 : 0,
          meta: out.meta ? JSON.stringify(out.meta) : null,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      messageId = row.id;
    }
  } catch (err) {
    log('error', 'ai chat could not save the answer', {
      ...errorFields(err),
      requestId: ids.requestId,
    });
  }
  // The agent loop settles each step itself.
  if (!prepared.agent) await settleSpend(db, month, estimate, cost, ids.requestId);
  try {
    await db.query
      .insertInto('ai_usage')
      .values({
        school_id: ids.schoolId,
        user_id: ids.userId,
        task: 'chat',
        model: model.id,
        prompt_version: prepared.promptVersion,
        input_tokens: used.inputTokens,
        output_tokens: used.outputTokens,
        cost_micros: cost,
        request_id: ids.requestId,
      })
      .execute();
  } catch (err) {
    log('error', 'ai chat could not book its usage', {
      ...errorFields(err),
      requestId: ids.requestId,
    });
  }

  // Slides, mind maps and charts it made are kept in the teacher's Saved list.
  if (messageId && !out.failed) {
    await keepOutputs(c.env, db, ids, out.text, out.meta?.charts ?? []);
  }

  if (nothing && out.refused) {
    await send({ type: 'error', ...out.refused });
  } else if (nothing && (out.failed || !out.stopped)) {
    await send({
      type: 'error',
      code: 'ai_unavailable',
      message: 'The assistant could not answer just now. Please try again.',
    });
  } else {
    await send({ type: 'done', messageId, stopped: out.stopped || out.refused !== null });
  }
  try {
    await writer.close();
  } catch {
    // Already closed by the client.
  }
  if (messageId) await maybeSummarise(db, prepared.summaryModel, ids, platformLimitMicros);
}
