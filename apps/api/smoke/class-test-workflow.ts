import { aiFileChecks } from './ai-files';
import { forgeChecks } from './forge';
import type { SmokeContext } from './online-exam';
import { questionChecks } from './questions';

/**
 * Smoke checks for the class test workflow: a folder, a test filed in it with
 * a date, a removed question brought back by Undo, the Database settings tab
 * and the operators' blueprints.
 */
export async function classTestWorkflowChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;

  await check(
    'a class test goes in a folder, gets a date, and Undo restores a question',
    async () => {
      await page.goto(`${base}/app/paper-tests`);
      await page.getByRole('button', { name: 'New folder' }).click();
      await page.getByLabel('Folder name').fill('Smoke term');
      await page.getByRole('button', { name: 'Create folder' }).click();
      await page.getByRole('button', { name: /^Smoke term/ }).click();
      await page.getByRole('button', { name: 'New test' }).first().click();
      await page.getByLabel('Test name').fill('Smoke filed test');
      const folder = await page.getByLabel('Folder').inputValue();
      if (!folder) throw new Error('the new test is not in the open folder');
      await page.getByRole('button', { name: new RegExp(ctx.chapter) }).click();
      await page.getByLabel('Questions').fill('1');
      await page.getByRole('button', { name: 'Create test (1 questions)' }).click();
      await page.getByRole('button', { name: 'Print' }).waitFor({ timeout: 10_000 });

      await page.getByRole('button', { name: 'Schedule & classes' }).click();
      await page.getByLabel('Test date').fill('2099-01-15');
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByText('Scheduled', { exact: true }).waitFor();

      await page.getByRole('button', { name: 'Remove', exact: true }).click();
      await page.getByText('This test has no questions left.').waitFor();
      await page.getByRole('button', { name: 'Undo' }).click();
      await page.getByRole('article').first().waitFor();

      await page.getByRole('button', { name: 'All tests' }).click();
      await page.getByRole('button', { name: /^Smoke term/ }).click();
      await page.getByRole('button', { name: 'Smoke filed test' }).first().click();
      await page.getByRole('button', { name: 'Delete test' }).click();
      await page.getByRole('button', { name: 'Yes, delete it' }).click();
      await page.waitForURL(/\/app\/paper-tests$/);
    },
  );

  await check('Settings shows the bank use and operators see the blueprints', async () => {
    await page.goto(`${base}/app/settings/database`);
    await page.getByText('By chapter').waitFor();
    await page.getByRole('cell', { name: new RegExp(ctx.chapter) }).waitFor();
    await page.goto(`${base}/app/admin`);
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Blueprints', exact: true })
      .click();
    await page.getByText('NEET (UG) full paper').waitFor();
  });
  await aiFileChecks(ctx);
  await questionChecks(ctx);
  await forgeChecks(ctx);
}
