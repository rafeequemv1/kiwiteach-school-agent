import type { SmokeContext } from './online-exam';

/**
 * Smoke check for saved outputs and MCP: a saved deck is listed in the chat's
 * Saved tab, opens in the deck editor and saves back; Settings → MCP refuses
 * a loopback address before any request leaves the Worker.
 */
export async function aiOutputChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('a saved deck opens from the Saved tab and saves back', async () => {
    await page.goto(`${base}/app/ai-chat`);
    // Saved through the API from the page (its session), as the chat does.
    await page.evaluate(`(async () => {
      const me = await (await fetch('/api/me')).json();
      const school = me.schools.find((s) => s.name === 'Smoke School').id;
      const res = await fetch('/api/schools/' + school + '/ai/outputs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'slides', title: 'Smoke deck', body: '# Smoke deck\\n## Light\\n- Rays travel straight' }),
      });
      if (!res.ok) throw new Error('save failed: ' + res.status);
    })()`);
    await page.reload();
    await page.getByLabel('Your question').fill('What is on my test calendar?');
    await page.keyboard.press('Enter');
    await page.getByRole('table', { name: /\d{4}$/ }).waitFor();
    await page.getByRole('button', { name: 'Saved', exact: true }).click();
    await page.getByRole('list', { name: 'Saved' }).getByText('Smoke deck').click();
    await page.getByLabel('Deck title').fill('Smoke deck, edited');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Saved', { exact: true }).last().waitFor();
  });

  await check('Settings → MCP refuses a loopback server address', async () => {
    await page.goto(`${base}/app/settings/mcp`);
    await page.getByLabel('Name').fill('Local');
    await page.getByLabel('Server address (https only)').fill('https://127.0.0.1/mcp');
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
    await page
      .getByRole('alert')
      .getByText('That address cannot be connected. Use a public https:// address.')
      .waitFor();
  });
}
