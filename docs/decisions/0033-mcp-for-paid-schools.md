# 0033: Claude and other AI apps connect by signing in, on paid plans

Date: 2026-12-25. Extends the MCP server of KiwiTeach (personal access tokens).

## Decision

- A teacher adds `https://www.kiwiteach.com/api/mcp` in Claude, ChatGPT or
  another MCP app and signs in (OAuth 2.1 with PKCE). KiwiTeach shows who is
  asking and where access goes; the teacher picks a school and presses Allow.
- Only schools on a plan whose pricing is not "free" can connect. The plan is
  checked when a token is made, when Allow is pressed and at every tool call,
  so a school that stops paying stops at once.
- No new table: the app's registration and the one-minute code are signed
  values, and the access itself is a row in `personal_access_tokens` (90 days),
  listed and revoked in Settings like any other. A code used twice revokes it.
- Apps read what the teacher's role may read, and can make a **draft** question
  paper. Changes that need the approval card (publish, edit, delete) are not
  offered, because an outside app cannot show that card.
- Pasted tokens stay, for apps that cannot sign in.
