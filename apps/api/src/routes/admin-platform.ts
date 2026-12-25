import { AI_MODEL_SLOTS, AiModelBody, routes } from '@kiwiteach/shared';
import { Hono } from 'hono';
import { fallbackModel } from '../ai/model';
import {
  allowedFor,
  chosenModels,
  forgetModels,
  hasKeyFor,
  modelFor,
  modelOptions,
} from '../ai/model-choice';
import type { AppEnv } from '../env';
import { ApiError } from '../errors';
import { now } from '../exams/exam-info';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';

/**
 * KiwiTeach's AI models, for operators (decision 0021). The platform branding
 * routes were removed (decision 0026).
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;

export const adminPlatformRoutes = new Hono<AppEnv>()
  .get(routes.adminAiModels.path, async (c) => {
    await asPlatform(c, OPERATOR, async () => undefined);
    const chosen = await chosenModels(c);
    const slots = await Promise.all(
      AI_MODEL_SLOTS.map(async (slot) => ({
        slot,
        chosen: chosen[slot] ?? null,
        effective: await modelFor(c, slot),
        fallback: fallbackModel(c.env, slot),
      })),
    );
    return c.json(
      routes.adminAiModels.response.parse({
        options: modelOptions(c.env),
        slots,
        fallback: fallbackModel(c.env),
      }),
    );
  })

  .patch(routes.setAiModel.path, validate('json', AiModelBody), async (c) => {
    const { slot, model } = c.req.valid('json');
    if (model !== null && !allowedFor(slot, model)) {
      throw new ApiError(
        400,
        'model_not_allowed',
        slot === 'agent'
          ? 'Choose a priced model that calls tools.'
          : slot === 'chat'
            ? 'Choose a priced model that streams answers.'
            : 'Choose a model from the priced list.',
      );
    }
    if (model !== null && !hasKeyFor(c.env, model)) {
      throw new ApiError(
        409,
        'model_needs_key',
        'Add the Claude API key to the server before choosing a Claude model.',
      );
    }
    await asPlatform(c, OPERATOR, async (db) => {
      if (model === null) {
        await db.query.deleteFrom('platform_ai_settings').where('slot', '=', slot).execute();
      } else {
        const values = { model, updated_by: c.var.user.id, updated_at: now() };
        await db.query
          .insertInto('platform_ai_settings')
          .values({ slot, ...values })
          .onConflict((oc) => oc.column('slot').doUpdateSet(values))
          .execute();
      }
      await platformAudit(c, db, 'platform.ai_model', slot, { model });
    });
    forgetModels();
    return c.json(routes.setAiModel.response.parse(ok));
  })

  .get(routes.platformAudit.path, async (c) => {
    const entries = await asPlatform(c, OPERATOR, async (db) => {
      const rows = await db.query
        .selectFrom('platform_audit_log')
        .select(['id', 'action', 'target', 'actor_id', 'created_at'])
        .orderBy('id', 'desc')
        .limit(50)
        .execute();
      const ids = [...new Set(rows.flatMap((r) => (r.actor_id ? [r.actor_id] : [])))];
      const people = ids.length
        ? await db.query
            .selectFrom('users')
            .select(['id', 'display_name', 'email'])
            .where('id', 'in', ids)
            .execute()
        : [];
      const name = new Map(people.map((p) => [p.id, p.display_name ?? p.email]));
      return rows.map((r) => ({
        id: r.id,
        action: r.action,
        target: r.target,
        actorName: r.actor_id ? (name.get(r.actor_id) ?? null) : null,
        createdAt: r.created_at,
      }));
    });
    return c.json(routes.platformAudit.response.parse({ entries }));
  });
