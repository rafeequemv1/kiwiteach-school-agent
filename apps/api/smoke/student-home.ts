import type { SmokeContext } from './online-exam';

const EMAIL = 'smoke-home-student@example.com';

/** A student goes from their home to a mock and back, and sees the result there. */
export async function studentHomeChecks(ctx: SmokeContext) {
  const { base, check } = ctx;
  const context = await ctx.browser.newContext();
  const page = await context.newPage();
  ctx.watch(page);
  const shot = async (name: string) => {
    if (!process.env.SMOKE_SHOTS) return;
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/student-${name}.png` });
  };
  try {
    await check('a student lands on their home, for the exam they chose', async () => {
      await ctx.signIn(page, EMAIL, 'student');
      await page.goto(`${base}/app/`);
      await page.waitForURL(/\/app\/home$/);
      await page.getByRole('heading', { name: 'NEET full mock test 1' }).waitFor();
      await page.getByRole('button', { name: 'IISER IAT' }).click();
      await page.getByRole('heading', { name: 'IAT mock test 1' }).waitFor();
      await shot('home-new');
    });

    await check('a student takes a mock from their home and comes back to the score', async () => {
      await page.getByRole('link', { name: 'Start test' }).first().click();
      await page.getByText('IAT smoke question 1', { exact: true }).waitFor();
      await page.keyboard.press('a');
      await page.getByRole('button', { name: 'Submit test' }).click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: /submit/i })
        .click();
      await page.getByText('/ 240').first().waitFor();
      await page.getByRole('button', { name: 'Back to dashboard' }).click();
      await page.waitForURL(/\/app\/home$/);
      await page.getByRole('heading', { name: 'IAT mock test 2' }).waitFor();
      await page.getByRole('heading', { name: 'Latest results' }).waitFor();
      await page.getByText('4 / 240').first().waitFor();
      await shot('home');
    });

    await check('past papers, mock tests, chapter tests and results open', async () => {
      await page.goto(`${base}/app/mock-tests`);
      await page.getByRole('link', { name: 'Take IAT mock test 1 again' }).waitFor();
      await shot('mocks');
      await page.goto(`${base}/app/chapter-tests`);
      await page.getByRole('searchbox', { name: 'Search chapters' }).fill('gravit');
      await page.getByRole('link', { name: 'Start Gravitation' }).waitFor();
      await shot('chapters');
      await page.goto(`${base}/app/results`);
      await page.getByText('4 / 240').waitFor();
      await shot('results');
      await page.goto(`${base}/app/past-papers`);
      await page.getByRole('button', { name: 'NEET', exact: true }).click();
      await page.getByRole('heading', { name: '2012' }).waitFor();
      await page.getByRole('link', { name: 'Start NEET 2012' }).click();
      await page.getByText('Smoke PYQ').first().waitFor();
      await shot('paper');
    });

    await check('the student pages fit a phone', async () => {
      await page.setViewportSize({ width: 375, height: 812 });
      for (const path of ['home', 'mock-tests', 'past-papers', 'chapter-tests', 'results']) {
        await page.goto(`${base}/app/${path}`);
        const tabs = page.getByRole('navigation', { name: 'Main sections' });
        await tabs.getByRole('link', { name: 'Results' }).waitFor();
        await page.getByRole('heading', { level: 1 }).waitFor();
        await shot(`phone-${path}`);
        const wide = Number(
          await page.evaluate(
            `(() => { const m = document.querySelector('main'); return m ? m.scrollWidth - m.clientWidth : 0; })()`,
          ),
        );
        if (wide > 0) throw new Error(`${path} is ${wide}px too wide`);
      }
    });
  } finally {
    await context.close();
  }
}
