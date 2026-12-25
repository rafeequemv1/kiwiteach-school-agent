import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * KiwiTeach as an MCP server (Settings, Connect Claude / Cursor): a teacher
 * makes a personal access token for one school and pastes it into Claude
 * Desktop, Cursor or another MCP client. The client then calls /api/mcp with
 * the token as a Bearer header and may use the tools the teacher's role
 * allows, while the school is on a paid plan (decision 0033). Apps that can
 * sign in need no pasted token (mcp-connect.ts). Not to be confused with Settings, MCP servers,
 * which goes the other way (the AI chat calling outside servers).
 */

const Ok = z.object({ ok: z.literal(true) });

/** Where MCP clients connect (Streamable HTTP, JSON-RPC over POST). */
export const MCP_ENDPOINT_PATH = '/api/mcp';
/** Every token starts with this, so a leaked one is easy to recognise. */
export const ACCESS_TOKEN_PREFIX = 'kt_pat_';
/** Most live tokens per person per school (also a database trigger). */
export const MAX_ACCESS_TOKENS = 10;
/** Expiry choices in days; null never expires. */
export const ACCESS_TOKEN_DAYS = [30, 90, 365] as const;

export const AccessToken = z.object({
  id: z.uuid(),
  name: z.string(),
  /** The token's first characters, e.g. "kt_pat_Ab12". */
  prefix: z.string(),
  createdAt: z.number(),
  lastUsedAt: z.number().nullable(),
  expiresAt: z.number().nullable(),
  revokedAt: z.number().nullable(),
});
export type AccessToken = z.infer<typeof AccessToken>;

export const CreateAccessTokenBody = z.strictObject({
  name: z.string().trim().min(1).max(60),
  days: z
    .union([z.literal(30), z.literal(90), z.literal(365)])
    .nullable()
    .default(90),
});

export const AccessTokenParams = z.object({ schoolId: z.uuid(), tokenId: z.uuid() });

export const AccessTokensResponse = z.object({
  tokens: z.array(AccessToken),
  /** The MCP tools this person's role may use in the school (names only). */
  tools: z.array(z.string()),
  /** On a paid plan: without one the MCP server answers with a request to upgrade. */
  paid: z.boolean(),
});

export const accessTokenRoutes = {
  accessTokens: {
    method: 'GET',
    path: '/api/schools/:schoolId/access-tokens',
    response: AccessTokensResponse,
  },
  createAccessToken: {
    method: 'POST',
    path: '/api/schools/:schoolId/access-tokens',
    body: CreateAccessTokenBody,
    /** `secret` is the token itself: shown once, never stored. */
    response: z.object({ token: AccessToken, secret: z.string() }),
  },
  revokeAccessToken: {
    method: 'DELETE',
    path: '/api/schools/:schoolId/access-tokens/:tokenId',
    response: Ok,
  },
} as const satisfies Record<string, RouteSpec>;
