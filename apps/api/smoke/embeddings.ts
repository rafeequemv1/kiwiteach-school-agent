import type { SmokeContext } from './online-exam';

/**
 * Embeddings and the quality check (operators): the bank is embedded in
 * batches until coverage is full, and an AI quality run checks every
 * question of the first chapter (the fake model finds nothing).
 */
export async function embeddingChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('an operator embeds the bank and runs a quality check', async () => {
    await page.goto(`${base}/app/admin/embeddings`);
    const bank = page.getByRole('listitem').filter({ hasText: 'Question bank' });
    await bank.getByRole('button', { name: 'Embed missing' }).click();
    await bank.getByText(/^(\d+) of \1 embedded \(100%\)$/).waitFor();
    await page.getByText('Map of a subject').waitFor();

    await page.goto(`${base}/app/admin/quality`);
    await page.getByRole('button', { name: 'Check unchecked questions' }).click();
    await page.getByText(/^(\d+) of \1 questions checked since they last changed\.$/).waitFor();
    await page.getByText('No findings here.').waitFor();
  });
}
