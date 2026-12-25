import {
  MCP_AUTHORIZE_PATH,
  MCP_CONNECT_PAGE,
  MCP_ENDPOINT_PATH,
  MCP_REGISTER_PATH,
  MCP_SCOPE,
  MCP_TOKEN_PATH,
} from '@kiwiteach/shared';
import { type Context, Hono } from 'hono';
import { setSignedCookie } from 'hono/cookie';
import * as z from 'zod';
import { newAccessToken } from '../auth/access-token';
import {
  nowSeconds,
  randomToken,
  sha256Base64url,
  sha256Hex,
  timingSafeEqual,
} from '../auth/crypto';
import { readConfig } from '../config';
import type { AppEnv } from '../env';
import { asUserId } from '../lib/tenant';
import {
  MAX_REDIRECT_URIS,
  makeClientId,
  readClientId,
  readCode,
  redirectAllowed,
  redirectMatches,
} from '../mcp-server/oauth';
import { rateLimitByIp } from '../middleware/rate-limit';
import { CONNECT_COOKIE, CONNECT_SECONDS, type ConnectFlow } from './mcp-connect';

/**
 * Signing in to KiwiTeach's MCP server (OAuth 2.1 as the MCP specification
 * asks: metadata, dynamic client registration, authorization code with PKCE).
 * The result is an ordinary access token (auth/access-token.ts): it is listed
 * and revoked in Settings like a pasted one. Clients are public: no secret.
 */

type Ctx = Context<AppEnv>;
const TOKEN_DAYS = 90;
const MAX_STATE = 1500;

const oauthError = (c: Ctx, error: string, description: string, status: 400 | 500 = 400) => {
  c.header('Cache-Control', 'no-store');
  return c.json({ error, error_description: description }, status);
};

const Register = z.object({
  client_name: z.string().trim().max(200).optional(),
  redirect_uris: z.array(z.string()).min(1).max(MAX_REDIRECT_URIS),
});

const TokenBody = z.object({
  grant_type: z.literal('authorization_code'),
  code: z.string().min(1).max(4000),
  client_id: z.string().min(1).max(8000),
  redirect_uri: z.string().min(1).max(2000),
  code_verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/),
});

const resourceMetadata = (c: Ctx) => {
  const { appUrl } = readConfig(c.env);
  return c.json({
    resource: `${appUrl}${MCP_ENDPOINT_PATH}`,
    resource_name: 'KiwiTeach',
    authorization_servers: [appUrl],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ['header'],
  });
};

/** Letters, digits and ordinary punctuation only: the name is shown on the consent page. */
const cleanName = (name: string | undefined) =>
  (name ?? '')
    .replace(/[^\p{L}\p{N} .,&()'_/-]/gu, '')
    .trim()
    .slice(0, 50) || 'An app';

export const mcpOauthRoutes = new Hono<AppEnv>()
  .get('/.well-known/oauth-protected-resource', resourceMetadata)
  .get(`/.well-known/oauth-protected-resource${MCP_ENDPOINT_PATH}`, resourceMetadata)
  .get('/.well-known/oauth-authorization-server', (c) => {
    const { appUrl } = readConfig(c.env);
    return c.json({
      issuer: appUrl,
      authorization_endpoint: `${appUrl}${MCP_AUTHORIZE_PATH}`,
      token_endpoint: `${appUrl}${MCP_TOKEN_PATH}`,
      registration_endpoint: `${appUrl}${MCP_REGISTER_PATH}`,
      scopes_supported: [MCP_SCOPE],
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code'],
      token_endpoint_auth_methods_supported: ['none'],
      code_challenge_methods_supported: ['S256'],
      authorization_response_iss_parameter_supported: true,
    });
  })

  .post(MCP_REGISTER_PATH, rateLimitByIp('PUBLIC_LIMITER'), async (c) => {
    const parsed = Register.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return oauthError(c, 'invalid_client_metadata', 'Send client_name and redirect_uris.');
    }
    const uris = parsed.data.redirect_uris;
    if (!uris.every(redirectAllowed)) {
      return oauthError(c, 'invalid_redirect_uri', 'That redirect address is not allowed.');
    }
    const name = cleanName(parsed.data.client_name);
    const id = await makeClientId(c.var.config.authSecret, { name, redirectUris: uris });
    c.header('Cache-Control', 'no-store');
    return c.json(
      {
        client_id: id,
        client_id_issued_at: nowSeconds(),
        client_name: name,
        redirect_uris: uris,
        grant_types: ['authorization_code'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: MCP_SCOPE,
      },
      201,
    );
  })

  .get(MCP_AUTHORIZE_PATH, rateLimitByIp('PUBLIC_LIMITER'), async (c) => {
    const q = c.req.query();
    const { appUrl, authSecret } = c.var.config;
    const client = await readClientId(authSecret, q.client_id ?? '');
    const redirect = q.redirect_uri ?? '';
    // Never send anyone to an address the app did not register: our own page explains instead.
    if (!client || !redirectMatches(client.redirectUris, redirect)) {
      return c.redirect(`${MCP_CONNECT_PAGE}?problem=app`, 302);
    }
    const state = q.state ?? '';
    const refuse = (error: string) => {
      const back = new URL(redirect);
      back.searchParams.set('error', error);
      if (state && state.length <= MAX_STATE) back.searchParams.set('state', state);
      back.searchParams.set('iss', appUrl);
      return c.redirect(back.toString(), 302);
    };
    if (q.response_type !== 'code') return refuse('unsupported_response_type');
    if (q.code_challenge_method !== 'S256' || !/^[\w-]{43}$/.test(q.code_challenge ?? '')) {
      return refuse('invalid_request');
    }
    if (state.length > MAX_STATE) return refuse('invalid_request');
    if (q.resource && q.resource.replace(/\/$/, '') !== `${appUrl}${MCP_ENDPOINT_PATH}`) {
      return refuse('invalid_target');
    }
    const flow: ConnectFlow = {
      nonce: randomToken(18),
      name: client.name,
      client: await sha256Hex(q.client_id ?? ''),
      redirect,
      state,
      challenge: q.code_challenge ?? '',
      exp: nowSeconds() + CONNECT_SECONDS,
    };
    await setSignedCookie(c, CONNECT_COOKIE, JSON.stringify(flow), authSecret, {
      prefix: 'host',
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: CONNECT_SECONDS,
    });
    return c.redirect(MCP_CONNECT_PAGE, 302);
  })

  .post(MCP_TOKEN_PATH, rateLimitByIp('AUTH_LIMITER'), async (c) => {
    const body = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
    if (body.grant_type !== 'authorization_code') {
      return oauthError(c, 'unsupported_grant_type', 'Only authorization_code is supported.');
    }
    const parsed = TokenBody.safeParse(body);
    if (!parsed.success) return oauthError(c, 'invalid_request', 'Something is missing.');
    const sent = parsed.data;
    const refused = () =>
      oauthError(c, 'invalid_grant', 'This code is not valid. Connect the app again.');
    const code = await readCode(c.var.config.authSecret, sent.code);
    const now = nowSeconds();
    if (
      !code ||
      code.exp < now ||
      code.redirect !== sent.redirect_uri ||
      code.client !== (await sha256Hex(sent.client_id)) ||
      !timingSafeEqual(code.challenge, await sha256Base64url(sent.code_verifier))
    ) {
      return refused();
    }
    const made = await newAccessToken();
    const first = await asUserId(c.env, code.user, async (db) => {
      const row = await db.query
        .insertInto('personal_access_tokens')
        .values({
          id: code.id,
          user_id: code.user,
          school_id: code.school,
          name: code.name,
          token_hash: made.hash,
          prefix: made.prefix,
          created_at: now,
          last_used_at: null,
          expires_at: now + TOKEN_DAYS * 86_400,
          revoked_at: null,
        })
        .onConflict((oc) => oc.column('id').doNothing())
        .returning('id')
        .executeTakeFirst();
      if (row) return true;
      // The code was used before: someone may have copied it, so its token ends too.
      await db.query
        .updateTable('personal_access_tokens')
        .set({ revoked_at: now })
        .where('user_id', '=', code.user)
        .where('id', '=', code.id)
        .where('revoked_at', 'is', null)
        .execute();
      return false;
    });
    if (!first) return refused();
    c.header('Cache-Control', 'no-store');
    return c.json({
      access_token: made.secret,
      token_type: 'Bearer',
      expires_in: TOKEN_DAYS * 86_400,
      scope: MCP_SCOPE,
    });
  });
