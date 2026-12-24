import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for decision 0018: the app installs (manifest and service
 * worker served with the right types under the app's strict policy, and
 * Chrome finds nothing missing), and "Try a demo" opens a sample school.
 */
export async function pwaDemoChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('the app serves its manifest and service worker under its own policy', async () => {
    await page.goto(`${base}/app/overview`);
    // No named functions inside evaluate: the test runner's transform would rename them.
    const [manifestRes, swRes, pageRes] = await page.evaluate(
      (paths) =>
        Promise.all(
          paths.map(async (path) => {
            const r = await fetch(path, { cache: 'no-store' });
            return {
              type: r.headers.get('content-type') ?? '',
              csp: r.headers.get('content-security-policy') ?? '',
              body: await r.text(),
            };
          }),
        ),
      ['/app/manifest.webmanifest', '/app/sw.js', '/app/overview'],
    );
    const link = await page.locator('link[rel=manifest]').getAttribute('href');
    const got = { manifest: manifestRes, sw: swRes, page: pageRes, link };
    if (!got.manifest || !got.sw || !got.page) throw new Error('fetch failed');
    if (got.link !== '/app/manifest.webmanifest') throw new Error(`manifest link: ${got.link}`);
    if (!got.manifest.type.includes('manifest+json')) {
      throw new Error(`manifest type: ${got.manifest.type}`);
    }
    const manifest = JSON.parse(got.manifest.body) as { start_url: string; scope: string };
    if (manifest.start_url !== '/app/' || manifest.scope !== '/app/') {
      throw new Error(`manifest scope: ${got.manifest.body}`);
    }
    if (!got.sw.type.includes('javascript')) throw new Error(`sw type: ${got.sw.type}`);
    if (!got.sw.body.includes('kt-app-')) throw new Error('sw.js is not the app worker');
    for (const directive of ["worker-src 'self'", "manifest-src 'self'", "script-src 'self'"]) {
      if (!got.page.csp.includes(directive)) throw new Error(`app CSP lacks ${directive}`);
    }
    // Analytics are allowed by host; inline scripts and eval stay forbidden in the app.
    const scripts = got.page.csp.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
    if (/unsafe-(inline|eval)/.test(scripts)) throw new Error(`app script-src: ${scripts}`);
  });

  await check(
    'the service worker controls /app/ and Chrome finds the app installable',
    async () => {
      // Browser code, typed loosely: this package is typed for Workers, not the DOM.
      const scope = await page.evaluate(async () => {
        const sw = (
          navigator as unknown as { serviceWorker: { ready: Promise<{ scope: string }> } }
        ).serviceWorker;
        const reg = await Promise.race([
          sw.ready,
          new Promise<null>((r) => setTimeout(() => r(null), 10_000)),
        ]);
        return reg?.scope ?? null;
      });
      if (scope !== `${base}/app/`) throw new Error(`service worker scope: ${scope}`);
      const cdp = await page.context().newCDPSession(page);
      const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as {
        installabilityErrors: { errorId: string }[];
      };
      // Installed Chrome (SMOKE_CHANNEL) counts the test's window as incognito.
      const errors = installabilityErrors.map((e) => e.errorId).filter((e) => e !== 'in-incognito');
      if (errors.length > 0) throw new Error(`not installable: ${errors.join(', ')}`);
      // Reload under the worker: the app still works and no API answer was cached.
      await page.reload();
      await page.getByRole('link', { name: 'Students' }).first().waitFor();
      const cached = await page.evaluate(async () => {
        type Store = { keys(): Promise<{ url: string }[]> };
        const all = caches as unknown as {
          keys(): Promise<string[]>;
          open(k: string): Promise<Store>;
        };
        const urls: string[] = [];
        for (const key of await all.keys()) {
          for (const req of await (await all.open(key)).keys()) urls.push(req.url);
        }
        return urls;
      });
      if (!cached.some((u) => u.includes('/app/assets/'))) throw new Error('app shell not cached');
      if (cached.some((u) => u.includes('/api/'))) throw new Error('an API answer was cached');
    },
  );

  await check('a demo start opens a bannered sample school without signing up', async () => {
    const context = await ctx.browser.newContext();
    const visitor = await context.newPage();
    ctx.watch(visitor);
    try {
      await visitor.goto(`${base}/signup`);
      // The sign-in pages no longer offer the demo; the API that starts one is kept.
      if ((await visitor.getByRole('button', { name: /demo/i }).count()) > 0) {
        throw new Error('the sign-up page still offers a demo');
      }
      const started = await visitor.evaluate(async () => {
        const res = await fetch('/api/auth/demo', { method: 'POST' });
        return res.status;
      });
      if (started !== 201) throw new Error(`demo start: ${started}`);
      await visitor.goto(`${base}/app/overview`);
      await visitor.getByText('Demo — data resets').waitFor();
      await visitor.goto(`${base}/app/students`);
      await visitor.getByText('Aanya Sharma').first().waitFor();
      await visitor.goto(`${base}/app/ai-chat`);
      await visitor.getByRole('textbox').first().fill('Which students need help?');
      await visitor.keyboard.press('Enter');
      await visitor.getByText('Students who need help').first().waitFor({ timeout: 15_000 });
      await visitor.getByRole('button', { name: 'Create your account' }).click();
      await visitor.waitForURL(/\/signup$/);
    } finally {
      await context.close();
    }
  });
}
