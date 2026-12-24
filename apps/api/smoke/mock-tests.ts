import type { SmokeContext } from './online-exam';

const EMAIL = 'smoke-mock-student@example.com';

/** A student takes the fixture's free mock test in the app and reviews the result. */
export async function mockTestChecks(ctx: SmokeContext) {
  await ctx.check('a student takes a mock test in the app and sees the review', async () => {
    const context = await ctx.browser.newContext();
    const page = await context.newPage();
    ctx.watch(page);
    try {
      await ctx.signIn(page, EMAIL, 'student');
      await page.goto(`${ctx.base}/app/`);
      await page.goto(`${ctx.base}/app/mock-tests`);
      // The fixture's test is in the IISER collection; this student chose NEET.
      await page.getByRole('button', { name: 'IISER IAT' }).click();
      await page.getByRole('heading', { name: 'Smoke Mock Test' }).waitFor();
      await page.getByRole('button', { name: 'Start test' }).click();
      await page.getByRole('timer').waitFor();
      await page.locator('.katex').first().waitFor();
      await page.keyboard.press('a');
      await page.getByRole('button', { name: 'Submit' }).click();
      await page.getByRole('button', { name: 'Yes, submit' }).click();
      await page.waitForURL(/\/app\/mock-tests\/results\/[^/]+$/);
      await page.getByText('You scored 4 out of 20').waitFor();
      await page.getByRole('button', { name: 'Back to mock tests' }).click();
      await page.getByText('Last score: 4 / 20').waitFor();
    } finally {
      await context.close();
    }
  });
}
