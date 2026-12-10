/**
 * NCERT / chapter chunk grounding stored on question_bank_neet.source_passages.
 */

import type { RetrievedChapterChunk } from './chapterForgeRetrieval';

export type QuestionSourcePassage = {
  chunk_id: string;
  citation_key: string;
  chapter_name: string;
  heading: string | null;
  excerpt: string;
  chunk_kind?: string | null;
  page_start?: number | null;
  page_end?: number | null;
};

export function passagesFromRetrievedChunks(
  chunks: RetrievedChapterChunk[],
  citationPrefix = ''
): QuestionSourcePassage[] {
  const out: QuestionSourcePassage[] = [];
  const seen = new Set<string>();
  for (const c of chunks || []) {
    const id = String(c.chunk_id || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const excerpt = String(c.content || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 400);
    out.push({
      chunk_id: id,
      citation_key: citationPrefix
        ? `${citationPrefix}${c.citationKey}`
        : String(c.citationKey || ''),
      chapter_name: String(c.chapter_name || ''),
      heading: c.heading != null ? String(c.heading) : null,
      excerpt,
      chunk_kind: c.chunk_kind != null ? String(c.chunk_kind) : null,
      page_start: c.page_start ?? null,
      page_end: c.page_end ?? null,
    });
  }
  return out;
}

export function normalizeSourcePassages(raw: unknown): QuestionSourcePassage[] | null {
  if (!Array.isArray(raw) || !raw.length) return null;
  const out: QuestionSourcePassage[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const chunk_id = String(r.chunk_id || '').trim();
    if (!chunk_id) continue;
    out.push({
      chunk_id,
      citation_key: String(r.citation_key || ''),
      chapter_name: String(r.chapter_name || ''),
      heading: r.heading != null ? String(r.heading) : null,
      excerpt: String(r.excerpt || '').slice(0, 800),
      chunk_kind: r.chunk_kind != null ? String(r.chunk_kind) : null,
      page_start:
        r.page_start != null && Number.isFinite(Number(r.page_start))
          ? Number(r.page_start)
          : null,
      page_end:
        r.page_end != null && Number.isFinite(Number(r.page_end))
          ? Number(r.page_end)
          : null,
    });
  }
  return out.length ? out : null;
}
