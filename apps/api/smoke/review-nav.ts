import type { Page } from 'playwright';

/** The question bank's two views for operators: Browse and Content. */
export const reviewNav = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Question bank views' })
    .getByRole('button', { name, exact: true });
