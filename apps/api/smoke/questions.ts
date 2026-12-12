import type { SmokeContext } from './online-exam';

/**
 * The school's own questions and the operators' question table: after the
 * AI chat saved own questions (smoke/ai-files.ts), the teacher finds them in
 * Browse > Our questions; the operator pages a collection in the question
 * table and previews bulk enrichment (a dry run, nothing saved), opens the
 * bank map and checks for figures on outside websites; a teacher opens the
 * bank map of the school's collections.
 */
export async function questionChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('a teacher sees and writes the school’s own questions', async () => {
    await page.goto(`${base}/app/question-bank-review`);
    await page
      .getByRole('navigation', { name: 'Question bank views' })
      .getByRole('button', { name: 'Browse', exact: true })
      .click();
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
  await check('an operator opens the bank map and checks outside figures', async () => {
    await page.getByRole('button', { name: 'Bank map' }).click();
    await page.getByRole('tree', { name: 'Bank map' }).waitFor();
    await page.getByRole('button', { name: 'Figures' }).click();
    await page.getByRole('button', { name: 'Check figures' }).click();
    await page.getByText(/outside addresses in \d+ rows/).waitFor();
  });
  await check('a teacher opens the bank map', async () => {
    await page.goto(`${base}/app/question-bank-review`);
    await page
      .getByRole('navigation', { name: 'Question bank views' })
      .getByRole('button', { name: 'Browse', exact: true })
      .click();
    await page.getByRole('tab', { name: 'Bank map' }).click();
    await page.getByRole('tree', { name: 'Bank map' }).waitFor();
  });
}
