# 0002: A shared zod contract instead of Hono RPC

Status: accepted (December 2026)

## Context

The browser and the Worker must agree on every route's input and output.
Hono offers RPC (`hc`), which infers a client from the server's route types.

## Decision

Each route is declared once in `packages/shared/src/contract.ts`: method,
path, query and body schemas, and response schema. The Worker validates input
with those schemas and parses its output through the response schema; the
browser's `callApi` validates every response against the same schema.

## Why not Hono RPC

- RPC types flow from the server's implementation, so the browser build
  depends on server code, and type-checking slows as routes grow.
- It checks types at compile time only. The contract also checks data at
  runtime, on both sides, which catches drift between deployed versions.
- Parsing output through the contract strips fields it does not list, so a
  query that selects too much cannot leak it.

## Consequences

- Adding a route means editing the contract first, which is the review point
  for API changes.
- zod runs in the browser. Using `import * as z from 'zod'` keeps it
  tree-shakable; the Worker bundle shrank from 454 KB to 97 KB of zod when we
  switched.
