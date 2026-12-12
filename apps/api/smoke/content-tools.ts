import { embeddingChecks } from './embeddings';
import { knowledgeChecks } from './knowledge';
import { materialChecks } from './materials';
import type { SmokeContext } from './online-exam';
import { siteBlogChecks } from './site-blog';

/**
 * Content tools: the operator imports a CSV into the bank (one row has no
 * answer and is held back by the preview), then sees the new questions in
 * the syllabus counts and an empty retired list. Then the static blog
 * (smoke/site-blog.ts) and Knowledge (smoke/knowledge.ts).
 */
export async function contentToolChecks(ctx: SmokeContext) {
  const { page, base, check, chapter } = ctx;
  await check('an operator previews and imports a CSV into the bank', async () => {
    const csv = [
      'question,option_a,option_b,option_c,option_d,correct,chapter,difficulty',
      `"Smoke import: what is $2+2$?",3,4,5,6,B,${chapter},Easy`,
      `Smoke import: noble gas?,Neon,Sodium,Iron,Carbon,A,${chapter},Medium`,
      `Smoke import: no answer?,a,b,c,d,,${chapter},Hard`,
    ].join('\n');
    await page.goto(`${base}/app/question-bank-review`);
    await page
      .getByRole('navigation', { name: 'Question bank views' })
      .getByRole('button', { name: 'Content', exact: true })
      .click();
    await page.getByLabel('Import file').setInputFiles({
      name: 'smoke.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv),
    });
    await page.getByText('2 ready · 1 with problems').waitFor();
    await page.getByText('Missing answer').waitFor();
    await page.getByRole('button', { name: 'Import 2 questions' }).click();
    await page.getByText(/Imported 2 questions; 0 already/).waitFor();
    await page.getByRole('button', { name: 'Syllabus' }).click();
    await page.getByText(/^4 questions · 0 retired$/).waitFor();
    await page.getByRole('button', { name: 'Retired' }).click();
    await page.getByText('0 retired questions').waitFor();
  });
  // Study materials and reference questions sit in the same Content tab.
  await materialChecks(ctx);
  await embeddingChecks(ctx);
  await siteBlogChecks(ctx);
  await knowledgeChecks(ctx);
}
