import type { SmokeContext } from './online-exam';

/**
 * Embeddings (operators): the bank is embedded in batches until coverage
 * is full, and the map of a subject shows.
 */
export async function embeddingChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('an operator embeds the bank', async () => {
    await page.goto(`${base}/app/admin/embeddings`);
    const bank = page.getByRole('listitem').filter({ hasText: 'Question bank' });
    await bank.getByRole('button', { name: 'Embed missing' }).click();
    await bank.getByText(/^(\d+) of \1 embedded \(100%\)$/).waitFor();
    await page.getByText('Map of a subject').waitFor();
  });
}
