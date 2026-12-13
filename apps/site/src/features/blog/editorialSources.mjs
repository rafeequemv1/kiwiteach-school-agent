/**
 * Shared by the app (editorialPosts.ts) and the static page generator, so the
 * article body and its numbered source list render the same everywhere.
 */
import { SUPPORT_EMAIL } from '@kiwiteach/shared/contact';

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Numbered "Sources" section; in-text citations link to #source-<n>. */
export function sourcesHtml(sources) {
  if (!sources?.length) return '';
  const items = sources
    .map(
      (s, i) =>
        `<li id="source-${i + 1}">${esc(s.title)}. ${esc(s.publisher)}${s.date ? `, ${esc(s.date)}` : ''}. <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.url)}</a>${s.note ? ` (${esc(s.note)})` : ''}</li>`,
    )
    .join('\n');
  return `\n<h2 id="sources">Sources</h2>\n<ol class="sources">\n${items}\n</ol>`;
}

export function reviewedLine(post) {
  return post.reviewed_at
    ? `<p class="reviewed"><em>Fact-checked against the sources below on ${esc(post.reviewed_at)}. Spotted an error? Write to ${SUPPORT_EMAIL}.</em></p>`
    : '';
}

export function fullArticleHtml(post) {
  return `${post.content.trim()}\n${reviewedLine(post)}${sourcesHtml(post.sources)}`;
}
