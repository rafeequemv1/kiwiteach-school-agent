import type { SmokeContext } from './online-exam';

/**
 * Files in the AI chat: a teacher attaches a text file, asks for MCQs from
 * it, sees the draft in the Paper panel, approves the card and gets a class
 * test of the school's own questions. Run late in the smoke test, so the
 * per-user AI limit (10 questions a minute) has room after the chat checks.
 */
export async function aiFileChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('a teacher attaches a file, gets MCQs drafted from it and saves them', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await page.locator('#chat-file-input').setInputFiles({
      name: 'laws.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Newton’s first law: a body stays at rest unless a force acts on it.'),
    });
    const files = page.getByRole('list', { name: 'Attached files' });
    await files.getByText('laws.txt').waitFor();
    await files.getByText('Reading…').waitFor({ state: 'detached' });
    await page.getByLabel('Your question').fill('Make 3 MCQs from this');
    await page.keyboard.press('Enter');
    const card = page.getByRole('region', { name: 'Needs your approval' }).last();
    await card.getByText(/^Save 3 questions as your school’s own questions/).waitFor();
    await page.getByRole('list', { name: 'Drafted questions' }).waitFor();
    await card.getByRole('button', { name: 'Approve' }).click();
    await card.getByText('Approved — done.').waitFor();
    await page.getByRole('region', { name: 'Questions in this test' }).waitFor();
  });
}
