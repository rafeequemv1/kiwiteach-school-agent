import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for KiwiTeach's own settings (decision 0021): the operator
 * renames the platform and sees the new name in the app shell, and the
 * prompt preview shows the assembled prompt with its fixed rules.
 */
export async function platformChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  const titleEndsWith = async (end: string) => {
    for (let i = 0; i < 50; i++) {
      if ((await page.title()).endsWith(end)) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`title: ${await page.title()}`);
  };

  await check('the operator renames the platform and the shell shows it', async () => {
    await page.goto(`${base}/app/admin`);
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Branding', exact: true })
      .click();
    const name = page.getByLabel('Product name');
    await name.fill('Smoke Teach');
    await page.getByRole('button', { name: 'Save branding' }).click();
    await page.getByText('Saved. Everyone sees the new branding').waitFor();
    // The shell refetches the branding after the save (no reload: the main
    // user is close to the per-user rate limit by this point of the run).
    await titleEndsWith('· Smoke Teach');
    // Back to the built-in name for the checks that follow.
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Branding', exact: true })
      .click();
    await page.getByRole('button', { name: 'Reset form to defaults' }).click();
    await page.getByRole('button', { name: 'Save branding' }).click();
    await titleEndsWith('· KiwiTeach');
  });

  await check('the operator previews the AI chat prompt with its fixed rules', async () => {
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Prompts', exact: true })
      .click();
    await page.getByRole('button', { name: /Tools: reading the school/ }).waitFor();
    await page.getByRole('button', { name: 'Preview the whole prompt' }).click();
    await page.getByLabel('With tools').check();
    await page
      .getByTestId('prompt-preview')
      .getByText(/press Approve/)
      .waitFor();
  });

  await check('the operator creates a custom role with a permission', async () => {
    await page
      .getByRole('navigation', { name: 'Admin' })
      .getByRole('button', { name: 'Roles & permissions', exact: true })
      .click();
    // As the old page: "Create role" in the role list opens a small form.
    await page.getByRole('button', { name: 'Create role' }).click();
    const form = page.getByRole('dialog');
    await form.getByLabel('Name').fill('Smoke lead');
    await form.getByRole('button', { name: 'Create', exact: true }).click();
    await page.getByText('Permissions granted (0 people have this role)').waitFor();
    await page.getByLabel('See members').check();
    await page.getByRole('button', { name: 'Save permissions' }).click();
    await page
      .getByRole('button', { name: 'Save permissions' })
      .and(page.locator(':disabled'))
      .waitFor();
  });
}
