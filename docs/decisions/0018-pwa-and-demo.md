# 0018 Installable app (PWA) and demo mode

## Context

The old app could be installed to the home screen (`src/platform/pwa`, a
manifest and a pass-through `sw.js` at `/`), and had a demo mode
(`src/features/demo-mode`): a client-side sample institute for admins, built
from static data, with a canned "school agent" instead of the AI. Prospective
schools could not try anything without an account.

## Decision

**PWA for `/app`.**

- `apps/web/public/manifest.webmanifest`: id, `start_url` and `scope` `/app/`,
  standalone, the site's icons copied in (192, 512, maskable, apple-touch),
  colours from the app tokens (`--kiwi-bg`, `--kiwi-sidebar`; dark theme colour
  in `index.html`).
- A service worker at `/app/sw.js` (source `apps/web/pwa/sw.js`, written by a
  small Vite plugin, `apps/web/pwa/plugin.ts`, that fills in the build's
  hashed app shell: the page, the entry chunk and what it imports up front,
  their CSS and the Inter/Lora fonts). Its scope is `/app/`, so it never
  touches the public site. Pages are network-first with the cached shell as
  the offline fallback; `/app/assets/*` is cache-first (hashed names);
  `/api/*` and everything outside `/app/` is never intercepted or cached.
- A new version waits; the app shows "New version of KiwiTeach — Reload" and
  only then tells the worker to take over, so a running test is never
  swapped mid-way. Registered only in production builds.
- The install banner is the old one: phones only, once, for seven seconds
  (or anywhere with `?install=1`); it uses `beforeinstallprompt` when the
  browser offers it, and otherwise explains (iOS: Share → Add to Home
  Screen; in-app browsers: open in Chrome or Safari).
- The site's `/sw.js` and manifest stay as they were. The site never
  registers its worker; if an old one from the previous app is still
  registered at `/`, the app's narrower `/app/` scope wins for app pages.
- **Policy.** `APP_CSP` gains only `worker-src 'self'; manifest-src 'self'`.
  While checking it, we found the app's own page never carried `APP_CSP`: the
  Worker asks the assets for `/app`, which the `_headers` rule `/app/*` does
  not match, so pages got the site's looser policy. `_headers` now has the
  same rules for `/app`, and Vite no longer inlines small fonts as `data:`
  URLs (KaTeX's), which the strict `font-src 'self'` refuses. `/app/sw.js` is
  `no-cache`.
- The smoke test checks content types and the policy, that the worker
  controls `/app/` and caches no `/api` answer, and asks Chrome itself
  (`Page.getInstallabilityErrors`) that nothing blocks installing.

**Demo mode.** The old demo was admins-only and in the browser. We keep its
sample institute, its look (the violet banner) and its canned assistant, but
make it what prospective schools need: "Try a demo school" on `/login` and
`/signup`, no sign-up. (The button was taken off both pages on 2026-12-24;
the API stays.)

- `POST /api/auth/demo` makes a throwaway teacher account and a school,
  "KiwiTeach Demo Institute", filled from fixtures (`apps/api/src/demo/`):
  two classes of eight made-up students, each with a demo account so their
  results are real attempts, and two closed online tests with everyone's
  graded attempt and subject breakdown. It signs the browser in for 24 hours.
  Every row is written through the tenant guard (school rows in the new
  school's scope, each attempt in its student's scope), in one atomic batch.
- Demo accounts are ordinary accounts with `users.demo_expires_at` set
  (migration 0036) and an email under `demo.kiwiteach.invalid`, which no one
  can receive mail at, so no one can sign in to one by code or Google; a check
  constraint ties the two together. Because a demo is just a member of its own
  school, the tenant guard keeps it out of every real school, and real users
  out of it. On top, `demo/limits.ts` refuses whatever reaches outside the
  sample school: email invitations, class and exam codes (looking one up names
  a real school), making, leaving or deleting schools, the logo upload (R2) and
  changing the account type (`403 demo_blocked`).
- The assistant gives canned answers from the same fixtures (who needs help,
  class averages, recent tests, the classes), like the old demo's school
  agent; it never calls Workers AI. Each answer books one micro-dollar.
- `requireSession` ends a demo at its time even before cleanup, and never
  extends it. The daily cron deletes ended demos: each demo teacher's school
  (through the guard, as its owner; everything in it cascades), then the demo
  accounts and their sessions, and past days' counters.
- Limits: 3 starts a minute per address (`DEMO_LIMITER`), 10 a day per address
  (`demo_starts`, keyed by a hash of the address), and at most 500 live demos.
- The banner says "Demo — data resets" and when; "Create your account" signs
  the demo out and opens sign-up.

**Left out.** Paper class tests are not seeded: they need licensed bank
questions a fresh school may not have. Demo exams have no paper, so their
question-level view is empty. A signed-in teacher who starts a demo replaces
their own session in that browser (their other sessions are untouched).
