import type { SmokeContext } from './online-exam';

/**
 * Smoke checks for KiwiTeach's own settings (decision 0021): the operator
 * creates a custom role with a permission and gives it to someone from
 * Manage members. (The branding page was removed, decision 0026.)
 */
export async function platformChecks(ctx: SmokeContext) {
  const { page, base, check } = ctx;
  await check('the operator creates a custom role with a permission', async () => {
    await page.goto(`${base}/app/admin`);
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

  await check('the operator gives the custom role from Manage members', async () => {
    await page.getByRole('tab', { name: 'Manage members' }).click();
    await page.getByText('No members found').waitFor();
    await page.getByRole('button', { name: 'Add member' }).click();
    await page.getByLabel('Find an account by name or email').fill('smoke@example.com');
    await page
      .getByRole('button', { name: /^Give the role to / })
      .first()
      .click();
    await page.getByText('1 people have this role').first().waitFor();
    await page.getByRole('button', { name: /^Remove the role from / }).click();
    await page.getByText('No members found').waitFor();
  });
}
