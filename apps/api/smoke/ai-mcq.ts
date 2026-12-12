import type { SmokeContext } from './online-exam';

/**
 * Smoke check for an MCQ paper the assistant wrote as free Markdown (the
 * fake model's live-shaped paper, cut off in its last question): the chat
 * shows a card, the Paper tab draws A4 pages with the answer key on demand,
 * and the paper saves as a class test of the school's own questions.
 */
export async function aiMcqChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('an MCQ paper the assistant wrote opens in the Paper tab and saves', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await page.getByLabel('Your question').fill('create a sample mcq question paper');
    await page.keyboard.press('Enter');
    await page.getByText('MCQ paper · 4 questions').first().waitFor();
    const pages = page.getByRole('region', { name: 'MCQ paper pages' });
    await pages.getByRole('region', { name: 'Question paper 1' }).waitFor();
    await pages
      .getByText('Which mirror is used as a rear-view mirror in vehicles?')
      .first()
      .waitFor();
    await page.getByText(/Unfinished questions left out: 1/).waitFor();
    await page.getByRole('button', { name: 'Show answer key' }).click();
    await pages.getByRole('region', { name: /^Answer key · / }).waitFor();
    await page.getByRole('button', { name: 'Save as class test' }).click();
    // The paper gave no answers: pick one, save the rest unanswered.
    await page.getByRole('button', { name: 'Question 1: answer B' }).click();
    await page.getByRole('button', { name: 'Save without them' }).click();
    await page.getByText(/^Saved to Class Tests as .*4 questions/).waitFor();
    await page.getByRole('button', { name: 'Open test' }).click();
    await page.waitForURL(/\/paper-tests\/[^/]+\/[^/]+$/);
    await page
      .getByText('Which mirror is used as a rear-view mirror in vehicles?')
      .first()
      .waitFor();
    const [, , , school, test] = new URL(page.url()).pathname.split('/');
    await page.evaluate(`fetch('/api/schools/${school}/tests/${test}', { method: 'DELETE' })`);
  });
}
