import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for what operators see of people's use: the test history, and
 * everyone's AI chats under Users (after aiChatChecks has made some).
 */
export async function adminUsageChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('the operator sees a submitted test in the test history', async () => {
    const saved = await page.evaluate(async () => {
      const post = (path: string, body: unknown) =>
        fetch(path, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
      const opened = await post('/api/me/tests', {
        kind: 'pyq',
        exam: 'neet',
        year: 2012,
        questionCount: 5,
      });
      const { attemptId } = (await opened.json()) as { attemptId: string };
      const result = { correct: 3, wrong: 1, durationSeconds: 600 };
      return (await post(`/api/me/tests/${attemptId}/finish`, result)).status;
    });
    if (saved !== 200) throw new Error(`finish: HTTP ${saved}`);
    await page.goto(`${base}/app/admin/test-history`);
    await page.getByText('3 right, 1 wrong, 1 left').waitFor();
    await page.getByText('11 of 20').waitFor();
    if (process.env.SMOKE_SHOTS) {
      await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/history.png` });
    }
  });

  await check('the operator reads an AI chat from Users', async () => {
    await page.goto(`${base}/app/admin/users`);
    await page.getByRole('tab', { name: 'AI chats' }).click();
    await page.waitForURL(/\/admin\/users\/ai-chats$/);
    await page
      .getByRole('button', { name: /messages/ })
      .first()
      .waitFor();
    if (process.env.SMOKE_SHOTS) {
      await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/chats.png` });
    }
    await page
      .getByRole('button', { name: /messages/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'All chats' }).waitFor();
    await page.getByText('KiwiTeach AI').first().waitFor();
    if (process.env.SMOKE_SHOTS) {
      await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/chat.png` });
    }
  });
}
