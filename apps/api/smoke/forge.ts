import type { SmokeContext } from './online-exam';

/**
 * Generate with AI in the class test creator: the confirm step shows the
 * cost and the school's allowance before anything is written. (The smoke
 * chapter has no text, so the check stops at the confirm step.)
 */
export async function forgeChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('the test creator shows the AI cost before generating questions', async () => {
    await page.goto(`${base}/app/paper-tests`);
    await page.getByRole('button', { name: 'New test' }).first().click();
    await page.getByRole('button', { name: new RegExp(ctx.chapter) }).click();
    await page.getByRole('button', { name: 'Generate with AI' }).click();
    await page.getByRole('button', { name: 'Check the cost' }).click();
    const confirm = page.getByRole('dialog', { name: 'Write 5 new questions with AI?' });
    await confirm.getByText(/of your school’s AI allowance/).waitFor();
    await confirm.getByText(/has no text yet/).waitFor();
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Check the cost' }).waitFor();
  });
}
