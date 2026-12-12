import type { SmokeContext } from './online-exam';

/**
 * Smoke check for the AI chat as an agent, with the fake model's script: a
 * teacher asks for a class test, watches the tool steps run live (folded
 * once the answer is in), sees an approval card,
 * approves it, opens the new test in the Paper pane and then in full.
 */
export async function aiAgentChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check(
    'the AI chat shows its steps live and makes a class test after approval',
    async () => {
      await page.goto(`${base}/app/ai-chat`);
      // [[slow]]: each fake model step takes a moment, so the live steps can be seen.
      await page.getByLabel('Your question').fill('Make a class test on chemistry [[slow]]');
      await page.keyboard.press('Enter');
      // While it works: the open step list, each step as it ends, and the status line.
      await page.getByRole('button', { name: 'Running tools', expanded: true }).waitFor();
      await page
        .getByRole('listitem')
        .filter({ hasText: 'Looking up chapters in your bank' })
        .waitFor();
      await page.getByRole('status').getByText('Thinking…').waitFor();
      // Afterwards the trace is folded into one line that opens again.
      const trace = page.getByRole('button', { name: 'Ran 2 tools', expanded: false });
      await trace.click();
      await page.getByText('Looking up chapters in your bank').waitFor();
      await page.getByText('Preparing the class test').waitFor();
      const card = page.getByRole('region', { name: 'Needs your approval' });
      await card.getByText(/^Make the class test “Agent test” with 1 questions/).waitFor();
      await page.getByText('Please approve the card to go ahead.').waitFor();
      await card.getByRole('button', { name: 'Approve' }).click();
      await card.getByText('Approved — done.').waitFor();
      await page.getByRole('list', { name: 'Suggested next steps' }).waitFor();
      await page.getByRole('button', { name: 'Show in Paper' }).click();
      await page.getByRole('region', { name: 'Questions in this test' }).waitFor();
      // The paper as it prints: two columns, as the old paper preview.
      await page.locator('.paper-page-rule').first().waitFor();
      await page.getByRole('button', { name: 'Open the test' }).click();
      await page.waitForURL(/\/app\/paper-tests\/[^/]+\/[^/]+$/);
      await page.getByRole('button', { name: 'Delete test' }).click();
      await page.getByRole('button', { name: 'Yes, delete it' }).click();
    },
  );
  await check('the AI chat creates a class after approval and opens it', async () => {
    const name = `Smoke ${Date.now() % 100000}`;
    await page.goto(`${base}/app/ai-chat`);
    // The key is spelled \u006eame so the chat's title (shown in the sidebar)
    // does not match later checks' getByLabel('Name').
    await page
      .getByLabel('Your question')
      .fill(`For my school: [[tool:create_class {"\\u006eame":"${name}"}]]`);
    await page.keyboard.press('Enter');
    const card = page.getByRole('region', { name: 'Needs your approval' }).last();
    await card.getByText(`Create the class “${name}” with its own join code.`).waitFor();
    await card.getByRole('button', { name: 'Approve' }).click();
    await card.getByText('Approved — done.').waitFor();
    await page.getByText(/^New class · join code /).waitFor();
    await page.getByRole('button', { name: 'Open the class' }).click();
    await page.waitForURL(/\/app\/students\/[^/]+\/[^/]+$/);
  });
}

/**
 * A failed step says why. Run last: the chat's per-user AI limit allows only
 * so many questions a minute, and the chat checks above use most of them.
 */
export async function aiFailedStepCheck(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('a failed tool step shows why it failed', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await page
      .getByLabel('Your question')
      .fill(
        'For my school: [[tool:create_class_test {"chapters":[{"chapterId":"made-up","count":1}]}]]',
      );
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Ran 1 tool' }).click();
    await page.getByText('Chapter not in your question bank').waitFor();
  });
}
