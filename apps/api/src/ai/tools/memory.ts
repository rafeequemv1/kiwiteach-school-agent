import { constraintOf } from '@kiwiteach/db';
import * as z from 'zod';
import { ApiError } from '../../errors';
import { blankCard, writeTool } from './types';

/**
 * "Remember this": the model writes a short note to the teacher's AI memory
 * (the same notes as Settings → AI memory, which the teacher can see and
 * delete). Like every write, it waits for the teacher to approve the card.
 */

const MAX_NOTES = 30;

export const rememberNoteTool = writeTool({
  name: 'remember_note',
  kind: 'write',
  permission: 'ai.use',
  description:
    'Saves a short, lasting note about the teacher or their classes to their AI memory, used in every later chat (e.g. "Teaches Plus 2 Physics; prefers 30 questions with mostly medium ones"). Use only when the teacher asks you to remember something, or states a standing preference. Not for one-off requests. One note of at most 300 characters, written in the third person. The teacher must approve it first.',
  parameters: {
    type: 'object',
    properties: { note: { type: 'string', description: 'The note, at most 300 characters' } },
    required: ['note'],
  },
  args: z.object({
    note: z
      .string()
      .transform((s) => s.replace(/\s+/g, ' ').trim())
      .pipe(z.string().min(3).max(300)),
  }),
  async propose({ db, userId }, args) {
    const [notes, same] = await Promise.all([
      db.query
        .selectFrom('ai_memories')
        .select((eb) => eb.fn.countAll<number>().as('n'))
        .where('user_id', '=', userId)
        .executeTakeFirst(),
      db.query
        .selectFrom('ai_memories')
        .select('id')
        .where('user_id', '=', userId)
        .where('content', '=', args.note)
        .executeTakeFirst(),
    ]);
    if (same) throw new ApiError(409, 'memory_exists', 'That note is already saved.');
    if (Number(notes?.n ?? 0) >= MAX_NOTES) {
      throw new ApiError(409, 'memory_limit', 'You can keep up to 30 notes. Delete one first.');
    }
    return { args, card: blankCard(args.note.slice(0, 80), { change: { note: args.note } }) };
  },
  async execute({ db, userId }, args) {
    try {
      const row = await db.query
        .insertInto('ai_memories')
        .values({ user_id: userId, content: args.note })
        .returning(['id'])
        .executeTakeFirstOrThrow();
      return {
        kind: 'change',
        tool: 'remember_note',
        name: args.note.slice(0, 80),
        count: null,
        day: null,
        at: null,
        id: String(row.id),
      };
    } catch (err) {
      if (constraintOf(err)?.detail === 'memory_limit') {
        throw new ApiError(409, 'memory_limit', 'You can keep up to 30 notes. Delete one first.');
      }
      throw err;
    }
  },
});
