# Spike: 10,000 mixed requests, zero cross-school rows

Run on 10 December 2026 against the all-Cloudflare design (D1, tenant guard,
cookie sessions), before any code was deployed. Reproduce with:

```bash
docker compose up -d
pnpm --filter @kiwiteach/api spike     # SPIKE_REQUESTS and SPIKE_CONCURRENCY to change the load
```

## What it does

`apps/api/spike/spike.ts` seeds 20 schools with
920 members: an owner, 4 teachers and 40 students each, plus 20 people who
teach in one school and study in the next. It migrates and seeds a throwaway local D1 database, signs every user in with
a real session, and starts the real Worker with `wrangler dev` (workerd, D1,
the tenant guard, the rate limiter) and sends
10,000 operations, 64 at a time, each as a random user with a valid session
cookie:

| Share | Operation                                      | Must get                                         |
| ----: | ---------------------------------------------- | ------------------------------------------------ |
|   30% | `GET /api/me`                                  | exactly the user's schools and roles             |
|   25% | `GET /api/schools/:own`                        | 200 with the user's role                         |
|   20% | `GET /api/schools/:other`                      | 404                                              |
|   13% | `GET /api/schools/:own/members`, up to 3 pages | staff: only that school's members; students: 403 |
|   10% | `GET /api/schools/:other/members`              | 404                                              |
|    2% | `POST /api/schools`                            | 201, or 409 once a user hits 10 schools          |

Every response is checked against the seeded ground truth.

## Result

```
HTTP requests: 10324 in 23.7 s (436/s), 64 in flight
Latency ms: p50 142.4, p95 191.5, p99 288.4, max 337.0

Responses:
  create 201             187
  create 409             1
  me 200                 3038
  members foreign 404    1019
  members own 200        486
  members own 403        1183
  school foreign 404     2014
  school own 200         2396

Foreign rows or wrong roles seen: 0
Failures: 0
```

The one 409 is a creator reaching the 10-school limit, as designed.
The earlier Postgres design ran the same test at 181 requests a second
(p50 349 ms) on the same machine.

No 5xx, no 429, no unexpected status, and no row from a school the user does
not belong to.

## How to read the numbers

The isolation result is the point. The speed numbers are not a forecast of
production: the Worker, its local D1 and the load generator shared one
4-core container. At 16 in flight the same machine gave a p50 of 40 ms.
Measure real latency from India once the first deploy exists.

## Online exams under load

`pnpm --filter @kiwiteach/api exam-load` (EXAMS, STUDENTS, SAVES to change the
load) publishes several exams and has every student start, autosave and submit
at the same moment. It checks every score against the student's last saved
answers and every teacher's counts. See
[decision 0008](decisions/0008-online-exams.md) for a run.
