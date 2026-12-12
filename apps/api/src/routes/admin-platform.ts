import {
  AI_MODEL_SLOTS,
  AiModelBody,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  PLATFORM_LOGO_PATH,
  PlatformBrandingBody,
  PUBLIC_PLATFORM_LOGO_PATH,
  routes,
} from '@kiwiteach/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { fallbackModel } from '../ai/model';
import { allowedFor, chosenModels, forgetModels, modelFor, modelOptions } from '../ai/model-choice';
import type { AppEnv } from '../env';
import { ApiError, errorResponse } from '../errors';
import { now } from '../exams/exam-info';
import { asPlatform } from '../lib/tenant';
import { validate } from '../lib/validate';
import { platformAudit } from '../platform/audit';
import { forgetBranding, platformBranding } from '../platform/branding';
import { sniffImage } from '../platform/image';

/**
 * KiwiTeach's own branding and AI models, for operators (decision 0021), and
 * the public read of the branding the app shell and sign-in page use.
 */

const OPERATOR = ['operator'] as const;
const ok = { ok: true } as const;
const tooBig = () => new ApiError(413, 'logo_size', 'Use an image under 512 KB.');
const badType = () => new ApiError(415, 'logo_type', 'Use a PNG, JPEG or WebP image.');

export const adminPlatformRoutes = new Hono<AppEnv>()
  .get(routes.platformBranding.path, async (c) => {
    const { logoKey: _key, ...branding } = await platformBranding(c);
    // The Worker caches it (platform/branding.ts); browsers ask each time so a change shows at once.
    c.header('cache-control', 'no-cache');
    return c.json(routes.platformBranding.response.parse(branding));
  })

  .get(PUBLIC_PLATFORM_LOGO_PATH, async (c) => {
    const { logoKey } = await platformBranding(c);
    const object = logoKey ? await c.env.FILES.get(logoKey) : null;
    if (!object) throw new ApiError(404, 'logo_not_found', 'No logo.');
    return new Response(object.body, {
      headers: {
        'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
        'cache-control': 'public, max-age=86400',
        'x-content-type-options': 'nosniff',
      },
    });
  })

  .patch(routes.setPlatformBranding.path, validate('json', PlatformBrandingBody), async (c) => {
    const body = c.req.valid('json');
    const values = {
      product_name: body.name,
      tagline: body.tagline || null,
      support_email: body.supportEmail,
      primary_color: body.primaryColor,
      accent_color: body.accentColor,
      updated_by: c.var.user.id,
      updated_at: now(),
    };
    await asPlatform(c, OPERATOR, async (db) => {
      await db.query
        .insertInto('platform_branding')
        .values({ id: 'default', ...values })
        .onConflict((oc) => oc.column('id').doUpdateSet(values))
        .execute();
      await platformAudit(c, db, 'platform.branding', null, { name: body.name });
    });
    forgetBranding();
    return c.json(routes.setPlatformBranding.response.parse(ok));
  })

  /** The logo: a PNG, JPEG or WebP of at most 512 KB, sent as the request body. */
  .put(
    PLATFORM_LOGO_PATH,
    // Exempt from the app-wide 64 KB limit (app.ts); this is the logo's own.
    bodyLimit({ maxSize: LOGO_MAX_BYTES, onError: (c) => errorResponse(c, tooBig()) }),
    async (c) => {
      const declared = c.req.header('content-type')?.split(';')[0]?.trim() ?? '';
      if (!(LOGO_TYPES as readonly string[]).includes(declared)) throw badType();
      if (Number(c.req.header('content-length') ?? 0) > LOGO_MAX_BYTES) throw tooBig();
      const old = await asPlatform(c, OPERATOR, async (db) => {
        const bytes = new Uint8Array(await c.req.arrayBuffer());
        if (bytes.byteLength === 0 || bytes.byteLength > LOGO_MAX_BYTES) throw tooBig();
        // Stored as what the bytes are; a file that is not the image it claims is refused.
        const type = sniffImage(bytes);
        if (!type || type !== declared) throw badType();
        const key = `platform/logo/${crypto.randomUUID().slice(0, 8)}`;
        await c.env.FILES.put(key, bytes, { httpMetadata: { contentType: type } });
        const row = await db.query
          .selectFrom('platform_branding')
          .select('logo_key')
          .where('id', '=', 'default')
          .executeTakeFirst();
        await db.query
          .insertInto('platform_branding')
          .values({
            id: 'default',
            product_name: (await platformBranding(c)).name,
            logo_key: key,
            updated_by: c.var.user.id,
          })
          .onConflict((oc) =>
            oc
              .column('id')
              .doUpdateSet({ logo_key: key, updated_by: c.var.user.id, updated_at: now() }),
          )
          .execute();
        await platformAudit(c, db, 'platform.logo', null);
        return row?.logo_key ?? null;
      });
      forgetBranding();
      if (old) c.executionCtx.waitUntil(c.env.FILES.delete(old));
      return c.json(routes.removePlatformLogo.response.parse(ok));
    },
  )

  .delete(routes.removePlatformLogo.path, async (c) => {
    const old = await asPlatform(c, OPERATOR, async (db) => {
      const row = await db.query
        .selectFrom('platform_branding')
        .select('logo_key')
        .where('id', '=', 'default')
        .executeTakeFirst();
      if (!row?.logo_key) return null;
      await db.query
        .updateTable('platform_branding')
        .set({ logo_key: null, updated_by: c.var.user.id, updated_at: now() })
        .where('id', '=', 'default')
        .execute();
      await platformAudit(c, db, 'platform.logo_remove', null);
      return row.logo_key;
    });
    forgetBranding();
    if (old) c.executionCtx.waitUntil(c.env.FILES.delete(old));
    return c.json(routes.removePlatformLogo.response.parse(ok));
  })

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
        options: modelOptions(),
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
