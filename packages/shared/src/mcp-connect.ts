import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * Connecting an app to KiwiTeach's MCP server by signing in (decision 0033).
 * The app sends the teacher's browser to MCP_AUTHORIZE_PATH; the Worker keeps
 * the request in a short-lived cookie and shows MCP_CONNECT_PAGE, where the
 * teacher picks a school and presses Allow.
 */

/** The page in the app that asks the teacher. */
export const MCP_CONNECT_PAGE = '/app/connect-app';
export const MCP_AUTHORIZE_PATH = '/api/oauth/authorize';
export const MCP_TOKEN_PATH = '/api/oauth/token';
export const MCP_REGISTER_PATH = '/api/oauth/register';

/** The one thing an app can ask for: what the teacher's own role allows. */
export const MCP_SCOPE = 'kiwiteach';

export const McpConnectRequest = z.object({
  /** The name the app gave itself; anyone can claim any name, so the page also shows `sendsTo`. */
  appName: z.string(),
  /** The website, or "an app on this computer", that receives the access. */
  sendsTo: z.string(),
  /** Sent back with the answer, so it answers this request and not a newer one. */
  nonce: z.string(),
  schools: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      /** On a paid plan: only these can be connected. */
      paid: z.boolean(),
    }),
  ),
});
export type McpConnectRequest = z.infer<typeof McpConnectRequest>;

export const McpConnectAnswer = z.discriminatedUnion('allow', [
  z.strictObject({
    allow: z.literal(true),
    nonce: z.string().min(16).max(128),
    schoolId: z.uuid(),
  }),
  z.strictObject({ allow: z.literal(false), nonce: z.string().min(16).max(128) }),
]);
export type McpConnectAnswer = z.infer<typeof McpConnectAnswer>;

export const mcpConnectRoutes = {
  mcpConnectRequest: {
    method: 'GET',
    path: '/api/mcp-connect',
    response: McpConnectRequest,
  },
  answerMcpConnect: {
    method: 'POST',
    path: '/api/mcp-connect',
    body: McpConnectAnswer,
    /** Where to send the browser: back to the app. */
    response: z.object({ redirect: z.string() }),
  },
} as const satisfies Record<string, RouteSpec>;
