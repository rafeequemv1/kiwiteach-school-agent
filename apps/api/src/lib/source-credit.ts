import { paperSources } from '@kiwiteach/shared/paper-source';

/** The small credit under the questions of past papers: who set them, with a link to their website. */
export function sourceCredit(exam: string, year: number | null): string {
  const links = paperSources(exam, year).map(
    (s) => `<a href="${s.url}" rel="noopener" title="${s.papers}">${s.short}</a>`,
  );
  return links.length === 0 ? '' : `<p class="source">Source: ${links.join(', ')}</p>`;
}

/** The credit a Worker-rendered page needs, by its address; empty when it shows no past questions. */
export function creditForPath(path: string): string {
  const pyq = /^\/(neet|iiser)\/pyq(?:\/(\d{4}))?(?:\/|$)/.exec(path);
  if (pyq) {
    return sourceCredit(pyq[1] === 'iiser' ? 'iiser-iat' : 'neet', pyq[2] ? Number(pyq[2]) : null);
  }
  if (path === '/neet/biology-diagram-questions') return sourceCredit('neet', null);
  return '';
}
