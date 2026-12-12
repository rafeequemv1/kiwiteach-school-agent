import type { TenantDb } from '@kiwiteach/db';
import {
  PROMPT_KEYS,
  PROMPT_MAX_CHARS,
  PromptDraftBody,
  PromptParams,
  PromptPreviewQuery,
  PromptRevertBody,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { buildTurns, DEFAULT_SECTIONS, FIXED_RULES, type PromptOverrides } from '../ai/prompt';
import { forgetPrompts, promptTag, publishedPrompts } from '../ai/prompt-overrides';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * Operators' overrides for the AI chat prompt (decision 0021). Each section
 * has at most one draft and one published version; publishing archives the
 * old one, and reverting publishes an older text again as a new version (or
 * goes back to the built-in text), so the history is never lost.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;

async function nextVersion(db: TenantDb, key: string) {
  const row = await db.query
    .selectFrom('prompt_versions')
    .select(({ fn }) => fn.max<number>('version').as('v'))
    .where('key', '=', key)
    .executeTakeFirst();
  return Number(row?.v ?? 0) + 1;
}

const archivePublished = (db: TenantDb, key: string) =>
  db.query
    .updateTable('prompt_versions')
    .set({ status: 'archived' })
    .where('key', '=', key)
    .where('status', '=', 'published');

async function rows(db: TenantDb, status: 'draft' | 'published') {
  return db.query
    .selectFrom('prompt_versions')
    .select(['key', 'version', 'body', 'created_at', 'published_at'])
    .where('status', '=', status)
    .execute();
}

/** Sample context for the preview, so every section the format uses shows. */
const SAMPLE = {
  chapter: { name: 'Motion', subject: 'Physics', passages: ['(passage from the chapter)'] },
  personal: {
    skill: { name: '(a teacher skill)', instructions: '(the skill instructions)' },
    memories: ['(a saved note)'],
  },
};

export const adminPromptRoutes = new Hono<AppEnv>()
  .get(routes.adminPrompts.path, async (c) => {
    const [published, drafts] = await asPlatform(c, OPERATOR, (db) =>
      Promise.all([rows(db, 'published'), rows(db, 'draft')]),
    );
    const sections = PROMPT_KEYS.map((key) => {
      const pub = published.find((r) => r.key === key);
      const draft = drafts.find((r) => r.key === key);
      return {
        key,
        defaultBody: DEFAULT_SECTIONS[key],
        fixedRules: FIXED_RULES[key] ?? null,
        published: pub
          ? { version: pub.version, body: pub.body, at: pub.published_at ?? pub.created_at }
          : null,
        draft: draft ? { version: draft.version, body: draft.body, at: draft.created_at } : null,
      };
    });
    const { tag } = await publishedPrompts(c);
    return c.json(
      routes.adminPrompts.response.parse({ sections, tag, maxChars: PROMPT_MAX_CHARS }),
    );
  })

  .get(routes.promptPreview.path, validate('query', PromptPreviewQuery), async (c) => {
    const { format, agent, drafts } = c.req.valid('query');
    const [published, draftRows] = await asPlatform(c, OPERATOR, (db) =>
      Promise.all([rows(db, 'published'), drafts === '1' ? rows(db, 'draft') : []]),
    );
    const live = new Map(published.map((r) => [r.key, r]));
    for (const d of draftRows) live.set(d.key, d);
    const overrides: PromptOverrides = {};
    for (const key of PROMPT_KEYS) {
      const row = live.get(key);
      if (row) overrides[key] = row.body;
    }
    const turns = buildTurns([], '(question)', SAMPLE.chapter, SAMPLE.personal, format, {
      summary: '(summary of older messages)',
      agentNow: agent === '1' ? '(now)' : null,
      prompts: overrides,
    });
    const tag = await promptTag([...live.values()]);
    return c.json(routes.promptPreview.response.parse({ prompt: turns[0]?.content ?? '', tag }));
  })

  .get(routes.promptHistory.path, validate('param', PromptParams), async (c) => {
    const { key } = c.req.valid('param');
    const versions = await asPlatform(c, OPERATOR, async (db) => {
      const list = await db.query
        .selectFrom('prompt_versions')
        .select(['version', 'status', 'body', 'created_at', 'published_at', 'created_by'])
        .where('key', '=', key)
        .orderBy('version', 'desc')
        .limit(50)
        .execute();
      const ids = [...new Set(list.flatMap((r) => (r.created_by ? [r.created_by] : [])))];
      const people = ids.length
        ? await db.query
            .selectFrom('users')
            .select(['id', 'display_name', 'email'])
            .where('id', 'in', ids)
            .execute()
        : [];
      const name = new Map(people.map((p) => [p.id, p.display_name ?? p.email]));
      return list.map((r) => ({
        version: r.version,
        status: r.status,
        body: r.body,
        createdAt: r.created_at,
        publishedAt: r.published_at,
        author: r.created_by ? (name.get(r.created_by) ?? null) : null,
      }));
    });
    return c.json(routes.promptHistory.response.parse({ versions }));
  })

  .patch(
    routes.savePromptDraft.path,
    validate('param', PromptParams),
    validate('json', PromptDraftBody),
    async (c) => {
      const { key } = c.req.valid('param');
      const { body } = c.req.valid('json');
      const version = await asPlatform(c, OPERATOR, async (db) => {
        const draft = await db.query
          .selectFrom('prompt_versions')
          .select(['id', 'version'])
          .where('key', '=', key)
          .where('status', '=', 'draft')
          .executeTakeFirst();
        if (draft) {
          await db.query
            .updateTable('prompt_versions')
            .set({ body, created_by: c.var.user.id, created_at: now() })
            .where('id', '=', draft.id)
            .execute();
          return draft.version;
        }
        const next = await nextVersion(db, key);
        await db.query
          .insertInto('prompt_versions')
          .values({ key, version: next, body, status: 'draft', created_by: c.var.user.id })
          .execute();
        return next;
      });
      return c.json(routes.savePromptDraft.response.parse({ version }));
    },
  )

  .delete(routes.discardPromptDraft.path, validate('param', PromptParams), async (c) => {
    const { key } = c.req.valid('param');
    await asPlatform(c, OPERATOR, (db) =>
      db.query
        .deleteFrom('prompt_versions')
        .where('key', '=', key)
        .where('status', '=', 'draft')
        .execute(),
    );
    return c.json(routes.discardPromptDraft.response.parse(ok));
  })

  .post(routes.publishPrompt.path, validate('param', PromptParams), async (c) => {
    const { key } = c.req.valid('param');
    const version = await asPlatform(c, OPERATOR, async (db) => {
      const draft = await db.query
        .selectFrom('prompt_versions')
        .select(['id', 'version'])
        .where('key', '=', key)
        .where('status', '=', 'draft')
        .executeTakeFirst();
      if (!draft)
        throw new ApiError(404, 'prompt_draft_not_found', 'There is no draft to publish.');
      await db.batch([
        archivePublished(db, key),
        db.query
          .updateTable('prompt_versions')
          .set({ status: 'published', published_at: now() })
          .where('id', '=', draft.id)
          .where('status', '=', 'draft'),
      ]);
      await platformAudit(c, db, 'platform.prompt_publish', key, { version: draft.version });
      return draft.version;
    });
    forgetPrompts();
    return c.json(routes.publishPrompt.response.parse({ version }));
  })

  .post(
    routes.revertPrompt.path,
    validate('param', PromptParams),
    validate('json', PromptRevertBody),
    async (c) => {
      const { key } = c.req.valid('param');
      const { version } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        if (version === null) {
          await archivePublished(db, key).execute();
        } else {
          const old = await db.query
            .selectFrom('prompt_versions')
            .select(['body', 'status'])
            .where('key', '=', key)
            .where('version', '=', version)
            .executeTakeFirst();
          if (!old || old.status === 'draft') {
            throw new ApiError(404, 'prompt_version_not_found', 'That version does not exist.');
          }
          if (old.status === 'published') return;
          const next = await nextVersion(db, key);
          await db.batch([
            archivePublished(db, key),
            db.query.insertInto('prompt_versions').values({
              key,
              version: next,
              body: old.body,
              status: 'published',
              created_by: c.var.user.id,
              published_at: now(),
            }),
          ]);
        }
        await platformAudit(c, db, 'platform.prompt_revert', key, { version });
      });
      forgetPrompts();
      return c.json(routes.revertPrompt.response.parse(ok));
    },
  );
