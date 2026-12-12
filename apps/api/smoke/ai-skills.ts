import { aiMcqChecks } from './ai-mcq';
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
    const sheet = page.getByRole('region', { name: /^Question paper, page 1 of / }).last();
    await page.getByText('Section B: Long answer questions').first().waitFor();
    await sheet.getByText('[2]', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Show marking scheme' }).last().click();
    await page.getByRole('region', { name: /^Marking scheme, page 1 of / }).waitFor();
  });
  await check(
    'the written paper saves as a class test that prints as a written paper',
    async () => {
      await page.getByRole('button', { name: 'Save as class test' }).last().click();
      await page.getByText(/^Saved to Class Tests as /).waitFor();
      await page.getByRole('button', { name: 'Print page', exact: true }).click();
      await page.waitForURL(/\/paper-tests\/[^/]+\/[^/]+\/print$/);
      const testPath = new URL(page.url()).pathname.replace(/\/print$/, '');
      await page
        .getByRole('region', { name: /^Question paper, page 1 of / })
        .first()
        .waitFor();
      await page.getByText('Section B: Long answer questions').first().waitFor();
      await page
        .getByRole('region', { name: /^Marking scheme, page 1 of / })
        .first()
        .waitFor();
      // No OMR sheet or paper sets for a written paper.
      if ((await page.getByLabel('OMR sheet').count()) > 0) throw new Error('OMR on written paper');
      await page.goto(`${base}/app/paper-tests`);
      await page.getByText('Written', { exact: true }).first().waitFor();
      await page.goto(`${base}${testPath}`);
      await page.getByRole('list', { name: 'Written questions' }).waitFor();
      const [, , , school, test] = testPath.split('/');
      await page.evaluate(`fetch('/api/schools/${school}/tests/${test}', { method: 'DELETE' })`);
    },
  );
  await aiMcqChecks(ctx);
  // Saved outputs and MCP (smoke.ts is at its size limit).
  await aiOutputChecks(ctx);
}
