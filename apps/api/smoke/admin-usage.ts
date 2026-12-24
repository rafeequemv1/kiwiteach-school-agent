import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for what operators see of people's use: the test history, and
 * everyone's AI chats under Users (after aiChatChecks has made some).
 */
export async function adminUsageChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('the operator sees a submitted test in the test history', async () => {
    const post = (path: string, body: unknown) =>
      page.evaluate(
        async ([to, json]) => {
          const headers = { 'content-type': 'application/json' };
          const res = await fetch(to, { method: 'POST', headers, body: json });
          return (await res.json()) as { attemptId?: string };
        },
        [path, JSON.stringify(body)] as const,
      );
    const test = { kind: 'pyq', exam: 'neet', year: 2012, questionCount: 5 };
    const { attemptId } = await post('/api/me/tests', test);
    const result = { correct: 3, wrong: 1, durationSeconds: 600 };
    await post(`/api/me/tests/${attemptId}/finish`, result);
    await page.goto(`${base}/app/admin/test-history`);
    await page.getByText('3 right, 1 wrong, 1 left').waitFor();
    await page.getByText('11 of 20').waitFor();
    if (process.env.SMOKE_SHOTS) {
      await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/history.png` });
    }
  });

  await check('the operator sees users in a table with what they chose', async () => {
    await page.goto(`${base}/app/admin/users`);
    await page.getByRole('columnheader', { name: 'Subjects taught' }).waitFor();
    await page.getByRole('cell', { name: 'Class 11', exact: true }).first().waitFor();
    if (process.env.SMOKE_SHOTS) {
      await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/users.png` });
    }
  });

  await check('the operator looks at the app as a student and comes back', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await page.getByRole('button', { name: 'smoke@example.com' }).click();
    await page.getByRole('menuitem', { name: 'Student view' }).click();
    await page.getByRole('heading', { name: 'NEET full mock test 1' }).waitFor();
    if (process.env.SMOKE_SHOTS) {
      await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/student-view.png` });
    }
    await page.goto(`${base}/app/past-papers`);
    await page.getByRole('link', { name: 'NTA' }).waitFor();
    await page.getByRole('button', { name: 'Leave student view' }).click();
    await page.waitForURL(/\/app\/ai-chat$/);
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
