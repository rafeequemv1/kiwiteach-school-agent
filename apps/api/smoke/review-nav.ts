import type { Page } from 'playwright';

/** A page of the review workspace's side list (Review, Flags, Review queue, Browse …). */
export const reviewNav = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Question bank views' })
    .getByRole('button', { name, exact: true });
