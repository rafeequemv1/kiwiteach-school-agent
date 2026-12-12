import type { TenantDb } from '@kiwiteach/db';
import {
  KB_PROMPT_DEFAULTS,
  KB_PROMPT_MAX_CHARS,
  KbPromptDraftBody,
  KbPromptRevertBody,
  KbPromptSetParams,
  KbPromptSetsQuery,
  NewKbPromptSetBody,
  RenameKbPromptSetBody,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { checkPlace } from '../lib/materials';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';
import { parsePrompts } from './prompts';

/**
 * Generation prompt sets (decision 0024). Each set has at most one draft
 * and one published version; publishing archives the old one, and reverting
 * publishes an older version again as a new one, so nothing is lost.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;
const now = () => Math.floor(Date.now() / 1000);

async function readSet(db: TenantDb, setId: string) {
  const set = await db.query
    .selectFrom('kb_prompt_sets as s')
    .select(['s.id', 's.kb_id', 's.name'])
    .where('s.id', '=', setId)
    .executeTakeFirst();
  if (!set) throw new ApiError(404, 'prompt_set_not_found', 'Prompt set not found.');
  return set;
}

async function setsWithVersions(db: TenantDb, ids?: string[], kbId?: string) {
  let q = db.query.selectFrom('kb_prompt_sets as s').select(['s.id', 's.kb_id', 's.name']);
  if (ids) q = q.where('s.id', 'in', ids);
  if (kbId) q = q.where((eb) => eb.or([eb('s.kb_id', '=', kbId), eb('s.kb_id', 'is', null)]));
  const sets = await q.orderBy('s.name').limit(200).execute();
  const versions = sets.length
    ? await db.query
        .selectFrom('kb_prompt_versions as v')
        .select([
          'v.set_id',
          'v.version',
          'v.prompts',
          'v.status',
          'v.created_at',
          'v.published_at',
        ])
        .where(
          'v.set_id',
          'in',
          sets.map((s) => s.id),
        )
        .where('v.status', 'in', ['draft', 'published'])
        .execute()
    : [];
  const info = (setId: string, status: 'draft' | 'published') => {
    const v = versions.find((r) => r.set_id === setId && r.status === status);
    return v
      ? { version: v.version, prompts: parsePrompts(v.prompts), at: v.published_at ?? v.created_at }
      : null;
  };
  return sets.map((s) => ({
    id: s.id,
    kbId: s.kb_id,
    name: s.name,
    published: info(s.id, 'published'),
    draft: info(s.id, 'draft'),
  }));
}

async function nextVersion(db: TenantDb, setId: string) {
  const row = await db.query
    .selectFrom('kb_prompt_versions')
    .select(({ fn }) => fn.max<number>('version').as('v'))
    .where('set_id', '=', setId)
    .executeTakeFirst();
  return Number(row?.v ?? 0) + 1;
}

const archivePublished = (db: TenantDb, setId: string) =>
  db.query
    .updateTable('kb_prompt_versions')
    .set({ status: 'archived' })
    .where('set_id', '=', setId)
    .where('status', '=', 'published');

export const kbPromptRoutes = new Hono<AppEnv>()
  .get(routes.kbPromptSets.path, validate('query', KbPromptSetsQuery), async (c) => {
    const { kbId } = c.req.valid('query');
    const sets = await asPlatform(c, OPERATOR, (db) => setsWithVersions(db, undefined, kbId));
    return c.json(
      routes.kbPromptSets.response.parse({
        sets,
        defaults: KB_PROMPT_DEFAULTS,
        maxChars: KB_PROMPT_MAX_CHARS,
      }),
    );
  })

  .post(routes.kbPromptSetCreate.path, validate('json', NewKbPromptSetBody), async (c) => {
    const { name, kbId } = c.req.valid('json');
    const set = await asPlatform(c, OPERATOR, async (db) => {
      if (kbId) await checkPlace(db, kbId, null);
      const id = crypto.randomUUID();
      await db.query
        .insertInto('kb_prompt_sets')
        .values({ id, kb_id: kbId, name, created_by: c.var.user.id })
        .execute();
      const [made] = await setsWithVersions(db, [id]);
      return made;
    });
    return c.json(routes.kbPromptSetCreate.response.parse({ set }));
  })

  .patch(
    routes.kbPromptSetRename.path,
    validate('param', KbPromptSetParams),
    validate('json', RenameKbPromptSetBody),
    async (c) => {
      const { setId } = c.req.valid('param');
      const { name } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await readSet(db, setId);
        await db.query
          .updateTable('kb_prompt_sets')
          .set({ name, updated_at: now() })
          .where('id', '=', setId)
          .execute();
      });
      return c.json(ok);
    },
  )

  .delete(routes.kbPromptSetDelete.path, validate('param', KbPromptSetParams), async (c) => {
    const { setId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, async (db) => {
      const set = await readSet(db, setId);
      await db.query.deleteFrom('kb_prompt_sets').where('id', '=', setId).execute();
      await platformAudit(c, db, 'knowledge.prompt_set_delete', setId, { name: set.name });
    });
    return c.json(ok);
  })

  .patch(
    routes.kbPromptSaveDraft.path,
    validate('param', KbPromptSetParams),
    validate('json', KbPromptDraftBody),
    async (c) => {
      const { setId } = c.req.valid('param');
      const prompts = JSON.stringify(c.req.valid('json').prompts);
      const version = await asPlatform(c, OPERATOR, async (db) => {
        await readSet(db, setId);
        const draft = await db.query
          .selectFrom('kb_prompt_versions')
          .select(['id', 'version'])
          .where('set_id', '=', setId)
          .where('status', '=', 'draft')
          .executeTakeFirst();
        if (draft) {
          await db.query
            .updateTable('kb_prompt_versions')
            .set({ prompts, created_by: c.var.user.id, created_at: now() })
            .where('id', '=', draft.id)
            .execute();
          return draft.version;
        }
        const next = await nextVersion(db, setId);
        await db.query
          .insertInto('kb_prompt_versions')
          .values({
            set_id: setId,
            version: next,
            prompts,
            status: 'draft',
            created_by: c.var.user.id,
          })
          .execute();
        return next;
      });
      return c.json(routes.kbPromptSaveDraft.response.parse({ version }));
    },
  )

  .delete(routes.kbPromptDiscardDraft.path, validate('param', KbPromptSetParams), async (c) => {
    const { setId } = c.req.valid('param');
    await asPlatform(c, OPERATOR, async (db) => {
      await readSet(db, setId);
      await db.query
        .deleteFrom('kb_prompt_versions')
        .where('set_id', '=', setId)
        .where('status', '=', 'draft')
        .execute();
    });
    return c.json(ok);
  })

  .post(routes.kbPromptPublish.path, validate('param', KbPromptSetParams), async (c) => {
    const { setId } = c.req.valid('param');
    const version = await asPlatform(c, OPERATOR, async (db) => {
      await readSet(db, setId);
      const draft = await db.query
        .selectFrom('kb_prompt_versions')
        .select(['id', 'version'])
        .where('set_id', '=', setId)
        .where('status', '=', 'draft')
        .executeTakeFirst();
      if (!draft) {
        throw new ApiError(404, 'prompt_draft_not_found', 'There is no draft to publish.');
      }
      await db.batch([
        archivePublished(db, setId),
        db.query
          .updateTable('kb_prompt_versions')
          .set({ status: 'published', published_at: now() })
          .where('id', '=', draft.id),
      ]);
      await platformAudit(c, db, 'knowledge.prompt_publish', setId, { version: draft.version });
      return draft.version;
    });
    return c.json(routes.kbPromptPublish.response.parse({ version }));
  })

  .get(routes.kbPromptHistory.path, validate('param', KbPromptSetParams), async (c) => {
    const { setId } = c.req.valid('param');
    const versions = await asPlatform(c, OPERATOR, async (db) => {
      await readSet(db, setId);
      const rows = await db.query
        .selectFrom('kb_prompt_versions')
        .select(['version', 'status', 'prompts', 'created_at', 'published_at'])
        .where('set_id', '=', setId)
        .orderBy('version', 'desc')
        .limit(50)
        .execute();
      return rows.map((r) => ({
        version: r.version,
        status: r.status,
        prompts: parsePrompts(r.prompts),
        createdAt: r.created_at,
        publishedAt: r.published_at,
      }));
    });
    return c.json(routes.kbPromptHistory.response.parse({ versions }));
  })

  .post(
    routes.kbPromptRevert.path,
    validate('param', KbPromptSetParams),
    validate('json', KbPromptRevertBody),
    async (c) => {
      const { setId } = c.req.valid('param');
      const { version } = c.req.valid('json');
      await asPlatform(c, OPERATOR, async (db) => {
        await readSet(db, setId);
        const old = await db.query
          .selectFrom('kb_prompt_versions')
          .select(['prompts', 'status'])
          .where('set_id', '=', setId)
          .where('version', '=', version)
          .executeTakeFirst();
        if (!old || old.status === 'draft') {
          throw new ApiError(404, 'prompt_version_not_found', 'That version does not exist.');
        }
        if (old.status === 'published') return;
        const next = await nextVersion(db, setId);
        await db.batch([
          archivePublished(db, setId),
          db.query.insertInto('kb_prompt_versions').values({
            set_id: setId,
            version: next,
            prompts: old.prompts,
            status: 'published',
            created_by: c.var.user.id,
            published_at: now(),
          }),
        ]);
        await platformAudit(c, db, 'knowledge.prompt_revert', setId, { version });
      });
      return c.json(ok);
    },
  );
