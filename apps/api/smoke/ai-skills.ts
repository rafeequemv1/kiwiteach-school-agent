import { aiOutputChecks } from './ai-outputs';
import type { SmokeContext } from './online-exam';

/**
 * Smoke check for the old School Agent's skills in the new chat, with the
 * fake model: Auto picks flash cards from the words used, the deck opens in
 * the side panel and turns over; a calendar question shows the calendar.
 */
export async function aiSkillChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('the AI chat makes flash cards and shows the deck in the side panel', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await page.getByLabel('Your question').fill('Make 3 flash cards on atoms');
    await page.keyboard.press('Enter');
    await page.getByText('Card 1 of 3').waitFor();
    const card = page.getByRole('button', { name: 'Card front, press to turn over' });
    await card.getByText('What is an atom?').waitFor();
    await page.getByRole('button', { name: 'Flip' }).click();
    await page.getByRole('button', { name: 'Card back, press to turn over' }).waitFor();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByText('Card 2 of 3').waitFor();
    const [csv] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save CSV' }).click(),
    ]);
    if (csv.suggestedFilename() !== 'Atoms flash cards.csv') {
      throw new Error(`cards file: ${csv.suggestedFilename()}`);
    }
  });

  await check('a lesson plan and the calendar open in the side panel', async () => {
    await page.getByLabel('Your question').fill('A 40 minute lesson plan on atoms');
    await page.keyboard.press('Enter');
    await page.getByRole('article', { name: 'Structure of the atom' }).waitFor();
    await page.getByRole('cell', { name: 'Warm-up' }).waitFor();
    await page.getByLabel('Your question').fill('What is on my test calendar?');
    await page.keyboard.press('Enter');
    await page.getByRole('table', { name: /\d{4}$/ }).waitFor();
    await page.getByRole('button', { name: /Scheduled tests and exams/ }).waitFor();
  });
  await check('a descriptive paper shows as a printed paper with its marking scheme', async () => {
    await page
      .getByLabel('Your question')
      .fill('A descriptive test on atoms with a marking scheme');
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('region', { name: 'Question paper' }).last();
    await sheet.getByText('Section B: Long answer questions').first().waitFor();
    await sheet.getByText('[5]', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Show marking scheme' }).last().click();
    await page.getByRole('region', { name: /^Marking scheme · Structure of the atom/ }).waitFor();
  });
  // Saved outputs and MCP (smoke.ts is at its size limit).
  await aiOutputChecks(ctx);
}
