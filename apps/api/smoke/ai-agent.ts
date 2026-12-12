import type { SmokeContext } from './online-exam';

/**
 * Smoke check for the AI chat as an agent, with the fake model's script: a
 * teacher asks for a class test, sees the tool steps and an approval card,
 * approves it, opens the new test in the Paper pane and then in full.
 */
export async function aiAgentChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('the AI chat runs tools and makes a class test after approval', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await page.getByLabel('Your question').fill('Make a class test on chemistry');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Ran 2 tools' }).click();
    await page.getByText('Looking up chapters in your bank').waitFor();
    await page.getByText('Preparing the class test').waitFor();
    const card = page.getByRole('region', { name: 'Needs your approval' });
    await card.getByText(/^Make the class test “Agent test” with 1 questions/).waitFor();
    await page.getByText('Please approve the card to go ahead.').waitFor();
    await card.getByRole('button', { name: 'Approve' }).click();
    await card.getByText('Approved — done.').waitFor();
    await page.getByRole('list', { name: 'Suggested next steps' }).waitFor();
    await page.getByRole('button', { name: 'Show in Paper' }).click();
    await page.getByRole('list', { name: 'Questions in this test' }).waitFor();
    await page.getByRole('button', { name: 'Open the test' }).click();
    await page.waitForURL(/\/app\/paper-tests\/[^/]+\/[^/]+$/);
    await page.getByRole('button', { name: 'Delete test' }).click();
    await page.getByRole('button', { name: 'Yes, delete it' }).click();
  });
}
