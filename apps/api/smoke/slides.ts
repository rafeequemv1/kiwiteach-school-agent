import { readFileSync } from 'node:fs';
import type { Page } from 'playwright';

/**
 * Slide deck checks for the AI chat smoke test, with the fake model's deck
 * (src/ai/fake-blocks.ts): its chapter figure (/files/…) shows as a picture,
 * the outside picture link it also holds never shows as text, chemistry and
 * maths render with KaTeX, and each of the old app's layouts is drawn.
 */

export const SLIDE_FIGURE = '/files/chapters/smoke/atom.png';

/** The local R2 bucket is empty in the smoke test: the figure is served from a fixture. */
export async function routeSlideFigure(page: Page) {
  const png = readFileSync('../web/public/pwa-512.png');
  await page.route(`**${SLIDE_FIGURE}`, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: png }),
  );
}

/** From the deck's second slide (Contents): walks the deck and checks each slide. */
export async function slideChecks(page: Page) {
  const deck = page.getByRole('region', { name: /^Slide \d+ of 7$/ });
  const next = page.getByRole('button', { name: 'Next slide' });
  await next.click();
  // Slide 3: the chapter figure, the notes, and no trace of the outside picture.
  const figure = deck.locator(`img[src="${SLIDE_FIGURE}"]`);
  await figure.waitFor();
  const loaded = await figure.evaluate(
    (img) => (img as unknown as { complete: boolean; naturalWidth: number }).naturalWidth,
  );
  if (!loaded) throw new Error('the slide figure did not load');
  await page.getByText('Notes: Draw it on the board').waitFor();
  // biome-ignore lint/performance/useDomNodeTextContent: Playwright's locator, not a DOM node; visible text is the point.
  const text = await page.locator('body').innerText();
  if (/wikimedia|Isaac_Newton|!\[/.test(text)) throw new Error('an outside picture showed as text');
  await next.click();
  await deck.getByText('How an atom becomes an ion').waitFor();
  await next.click();
  await deck.getByText('Meaning', { exact: true }).waitFor();
  await deck.locator('.katex').first().waitFor();
  await next.click();
  await deck.getByText('Hydrogen bond').waitFor();
  await next.click();
  await deck.getByText('Recap').waitFor();
  if ((await deck.locator('.katex').count()) < 3) throw new Error('recap chemistry not rendered');
}
