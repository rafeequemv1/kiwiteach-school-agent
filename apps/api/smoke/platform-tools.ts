import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for KiwiTeach as an MCP server and the blog AI helpers: the
 * owner makes an access token in Settings and an MCP client lists the tools
 * with it; an operator drafts a blog post from a topic (fake model).
 */
export async function platformToolChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('a teacher makes an MCP access token and a client lists the tools', async () => {
    await page.goto(`${base}/app/settings/connect`);
    await page.getByRole('heading', { name: 'Connect Claude / Cursor' }).waitFor();
    await page.getByRole('button', { name: 'Create token' }).click();
    await page.getByText('Copy this token now. It is shown only once.').waitFor();
    const secret =
      (await page
        .locator('code', { hasText: /^kt_pat_/ })
        .first()
        .textContent()) ?? '';
    if (!secret.startsWith('kt_pat_')) throw new Error('no token shown');
    await page.getByText(secret.slice(0, 12)).first().waitFor();
    const res = await page.request.post(`${base}/api/mcp`, {
      headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
      data: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    });
    const body = (await res.json()) as { result?: { tools?: { name: string }[] } };
    if (!body.result?.tools?.some((t) => t.name === 'list_classes')) {
      throw new Error(`tools/list: ${res.status()}`);
    }
    await page.getByRole('button', { name: 'Revoke' }).first().click();
    await page.getByText('Revoked').first().waitFor();
  });

  await check('an operator drafts a blog post with the AI helper', async () => {
    await page.goto(`${base}/app/admin`);
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Blog', exact: true })
      .click();
    await page.getByRole('button', { name: 'New post' }).click();
    await page.getByLabel('Topic', { exact: true }).fill('Revising optics for NEET');
    await page.getByRole('button', { name: 'Draft from topic' }).click();
    await page.getByText('Draft added to the body.', { exact: false }).waitFor();
    const body = await page.getByRole('textbox', { name: 'Body' }).inputValue();
    if (!body.trim()) throw new Error('draft body is empty');
  });
}
