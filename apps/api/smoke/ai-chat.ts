import type { SmokeContext } from './online-exam';
import { routeSlideFigure, slideChecks } from './slides';

/**
 * Smoke checks for the AI chat, with the fake model: a teacher asks a
 * question, the answer streams in with its maths rendered, and the chat is in
 * the sidebar after a reload; skills and memory reach the answer; slides and
 * mind maps open in the side panel.
 */
const GREETING = /^(Morning|Afternoon|Evening), /;

/** Opens + → Skills and picks one. */
async function pickSkill(page: SmokeContext['page'], name: string) {
  await page.getByRole('button', { name: 'Add attachments and sources' }).click();
  await page.getByRole('menuitem', { name: /^Skills/ }).click();
  await page.getByRole('menuitemradio', { name, exact: true }).click();
}
export async function aiChatChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check('a teacher asks the AI chat and sees the answer stream in', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await page.getByRole('heading', { name: GREETING }).waitFor();
    await page.getByLabel('Your question').fill('What is the area of a circle?');
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/app\/ai-chat\/[^/]+\/[^/]+$/);
    await page.getByText('You asked: What is the area of a circle?').waitFor();
    await page.locator('.katex').first().waitFor();
  });

  await check('the chat is listed in the sidebar and opens again', async () => {
    await page.reload();
    const item = page.getByRole('button', { name: 'What is the area of a circle?', exact: true });
    await item.waitFor();
    await page.getByText('You asked: What is the area of a circle?').waitFor();
    await page.getByRole('button', { name: 'Chat options: What is the area of a circle?' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('heading', { name: GREETING }).waitFor();
  });

  await check('a teacher adds skills and a memory note and uses a skill in a chat', async () => {
    await page.goto(`${base}/app/skills`);
    await page.getByRole('button', { name: 'Add example skills' }).click();
    await page.getByRole('button', { name: 'Add example skills' }).waitFor({ state: 'detached' });
    await page.getByText('Explain simply').waitFor();
    await page.getByRole('button', { name: 'Memory', exact: true }).click();
    await page.getByLabel('New note').fill('I teach Class 9 Science (CBSE).');
    await page.getByRole('button', { name: 'Remember' }).click();
    await page.getByText('I teach Class 9 Science (CBSE).').waitFor();
    await page.goto(`${base}/app/ai-chat`);
    await pickSkill(page, 'Lesson plan');
    await page.getByLabel('Your question').fill('Plan a lesson on atoms');
    await page.keyboard.press('Enter');
    await page.getByText('Using the skill Lesson plan.').waitFor();
    await page.getByText('I remember 1 note.').waitFor();
  });

  await check('the chat makes slides, a mind map and a class test', async () => {
    await page.goto(`${base}/app/ai-chat`);
    await routeSlideFigure(page);
    await pickSkill(page, 'Slides');
    await page.getByLabel('Your question').fill('Slides on atoms');
    await page.keyboard.press('Enter');
    await page.getByRole('region', { name: 'Slide 1 of 7' }).waitFor();
    await page.getByRole('button', { name: 'Next slide' }).click();
    await page.getByRole('region', { name: 'Slide 2 of 7' }).getByText('Contents').waitFor();
    await slideChecks(page);
    const [deck] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download PowerPoint' }).click(),
    ]);
    if (deck.suggestedFilename() !== 'Atoms.pptx') {
      throw new Error(`deck file: ${deck.suggestedFilename()}`);
    }

    await pickSkill(page, 'Mindmap');
    await page.getByLabel('Your question').fill('A mind map of atoms');
    await page.keyboard.press('Enter');
    await page.getByRole('img', { name: 'Mind map: Atoms' }).waitFor();

    await page.goto(`${base}/app/ai-chat`);
    await page.getByRole('button', { name: 'Add attachments and sources' }).click();
    await page.getByRole('menuitem', { name: /^Chapter/ }).click();
    await page.getByRole('button', { name: new RegExp(ctx.chapter) }).click();
    await page.getByRole('button', { name: 'Add attachments and sources' }).click();
    await page.getByRole('menuitem', { name: /^Class test/ }).click();
    await page.getByLabel('Number of questions').fill('1');
    await page.getByRole('button', { name: 'Make the test' }).click();
    await page.getByText(/^Made “.+” with 1 questions\.$/).waitFor();
    await page.getByRole('button', { name: 'Open the test' }).click();
    await page.waitForURL(/\/app\/paper-tests\/[^/]+\/[^/]+$/);
    await page.getByRole('button', { name: 'Delete test' }).click();
    await page.getByRole('button', { name: 'Yes, delete it' }).click();
  });
}
