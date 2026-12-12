import { makeDocx } from '../test/zip-fixture';
import type { SmokeContext } from './online-exam';

/**
 * Knowledge (decision 0024): the operator creates a collection, adds a
 * chapter, uploads its text (a .txt and a Word file), generates AI drafts (the fake model in the
 * smoke test), approves one into the bank and writes AI study notes.
 */
export async function knowledgeChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('an operator builds a knowledge base and generates drafts from it', async () => {
    await page.goto(`${base}/app/admin`);
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Knowledge', exact: true })
      .click();
    // As the old page: "New collection" opens a form in a dialog.
    await page.getByRole('button', { name: 'New collection' }).click();
    const form = page.getByRole('dialog');
    await form.getByLabel('Name', { exact: true }).fill('Smoke knowledge');
    await form.getByLabel('Exam', { exact: true }).fill('NEET');
    await form.getByRole('button', { name: 'New collection' }).click();
    const row = page.getByRole('listitem').filter({ hasText: 'Smoke knowledge' });
    await row.getByRole('button', { name: 'Open' }).click();
    // As the old explorer: a dashed "New chapter" card opens the chapter form.
    await page.getByRole('button', { name: 'New chapter' }).click();
    const chapterForm = page.getByRole('dialog');
    await chapterForm.getByLabel('Class', { exact: true }).fill('Class 12');
    await chapterForm.getByLabel('Subject', { exact: true }).fill('Physics');
    await chapterForm.getByLabel('Chapter name').fill('Smoke optics');
    await chapterForm.getByRole('button', { name: 'Add chapter' }).click();
    await page.getByRole('heading', { name: 'Files: Smoke optics' }).waitFor();
    await page.getByLabel('Upload files').setInputFiles({
      name: 'optics.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Lenses form images. The lens formula is 1/v - 1/u = 1/f.'),
    });
    await page.getByText(/characters read/).waitFor();
    await page.getByLabel('Upload files').setInputFiles({
      name: 'optics.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from(await makeDocx(['A convex lens converges light.'])),
    });
    await page
      .getByText(/characters read/)
      .nth(1)
      .waitFor();
    await page.getByRole('button', { name: 'Generate drafts' }).click();
    await page.getByText('Finished', { exact: true }).waitFor({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Approve', exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Approve', exact: true }).first().click();
    await page.getByText(/^2 drafts$/).waitFor();
    await page.getByRole('button', { name: 'Generate notes with AI' }).click();
    await page.getByText('Saved as a note in the study materials.').waitFor();
  });
}
