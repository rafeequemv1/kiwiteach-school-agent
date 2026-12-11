import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for the AI chat, with the fake model: a teacher asks a
 * question, the answer streams in with its maths rendered, and the chat is in
 * the sidebar after a reload.
 */
export async function aiChatChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('a teacher asks the AI chat and sees the answer stream in', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await page.getByRole('heading', { name: 'What are we teaching today?' }).waitFor();
    await page.getByLabel('Your question').fill('What is the area of a circle?');
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/app\/ai-chat\/[^/]+\/[^/]+$/);
    await page.getByText('You asked: What is the area of a circle?').waitFor();
    await page.locator('.katex').first().waitFor();
    await page.getByRole('heading', { name: 'What is the area of a circle?' }).waitFor();
  });

  await check('the chat is listed in the sidebar and opens again', async () => {
    await page.reload();
    const item = page.getByRole('button', { name: 'What is the area of a circle?' });
    await item.waitFor();
    await page.getByText('You asked: What is the area of a circle?').waitFor();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete' }).last().click();
    await page.getByRole('heading', { name: 'What are we teaching today?' }).waitFor();
  });
}
