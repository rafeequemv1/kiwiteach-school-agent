import type { SmokeContext } from './online-exam';

/**
 * The school's own questions and the operators' question table: after the
 * AI chat saved own questions (smoke/ai-files.ts), the teacher finds them in
 * Browse > Our questions; the operator pages a collection in the question
 * table and previews bulk enrichment (a dry run, nothing saved).
 */
export async function questionChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('a teacher sees and writes the school’s own questions', async () => {
    await page.goto(`${base}/app/question-bank-review`);
    await page.getByRole('tab', { name: 'Browse' }).click();
    await page.getByRole('tab', { name: 'Our questions' }).click();
    await page.getByRole('button', { name: 'New question' }).click();
    const form = page.getByRole('form', { name: 'New question' });
    await form.getByLabel('Question', { exact: true }).fill('Smoke own: what is $3+3$?');
    await form.getByLabel('Options, one per line (2 to 6)').fill('5\n6\n7\n8');
    await form.getByRole('button', { name: 'Save changes' }).click();
    await page.getByText('Smoke own: what is').waitFor();
  });
  await check('an operator pages the question table and previews enrichment', async () => {
    await page.goto(`${base}/app/admin/question-table`);
    await page.getByLabel('Collection').first().selectOption({ index: 1 });
    await page
      .getByText(/^\d+ questions$/)
      .first()
      .waitFor();
    await page.getByRole('button', { name: 'Bulk AI enrich' }).click();
    await page.getByRole('button', { name: 'Preview (dry run)' }).click();
    await page.getByText(/questions, \d+ with a blank field\./).waitFor();
  });
}
