# Spike: 10,000 mixed requests, zero cross-school rows

Run on 10 December 2026, before any code was deployed. Reproduce with:

```bash
docker compose up -d
pnpm --filter @kiwiteach/api spike     # SPIKE_REQUESTS and SPIKE_CONCURRENCY to change the load
```

## What it does

`apps/api/spike/spike.ts` creates a fresh database and seeds 20 schools with
920 members: an owner, 4 teachers and 40 students each, plus 20 people who
teach in one school and study in the next. It starts the real Worker with
`wrangler dev` (workerd, Hyperdrive emulation, the rate limiter) and sends
10,000 operations, 64 at a time, each as a random user with a valid signed
token:

| Share | Operation                                      | Must get                                         |
| ----: | ---------------------------------------------- | ------------------------------------------------ |
|   30% | `GET /api/me`                                  | exactly the user's schools and roles             |
|   25% | `GET /api/schools/:own`                        | 200 with the user's role                         |
|   20% | `GET /api/schools/:other`                      | 404                                              |
|   13% | `GET /api/schools/:own/members`, up to 3 pages | staff: only that school's members; students: 403 |
|   10% | `GET /api/schools/:other/members`              | 404                                              |
|    2% | `POST /api/schools`                            | 201, or 409 once a user hits 10 schools          |

Every response is checked against ground truth written by the database admin.

## Result

```
HTTP requests: 10296 in 56.8 s (181/s), 64 in flight
Latency ms: p50 348.9, p95 436.3, p99 479.7, max 606.0

Responses:
  create 201             198
  me 200                 2972
  members foreign 404    1007
  members own 200        444
  members own 403        1138
  school foreign 404     1954
  school own 200         2583

Foreign rows or wrong roles seen: 0
Failures: 0
```

No 5xx, no 429, no unexpected status, and no row from a school the user does
not belong to.

## How to read the numbers

The isolation result is the point. The speed numbers are not a forecast of
production: the Worker, Postgres and the load generator shared one 4-core
container, and Miniflare's Hyperdrive is a plain TCP proxy, so every request
opened and authenticated a new Postgres connection. In production Hyperdrive
keeps warm connections near the database, Workers run across many machines,
and a 300-request trial at 16 in flight already showed a p50 of 97 ms on the
same box. Measure real latency from India once the staging deploy exists.
