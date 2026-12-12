import type { TenantDb } from '@kiwiteach/db';
import type { SlideFigure } from '@kiwiteach/shared';
import type { Turn } from '../ai/model';
import { bank } from '../lib/class-test';
import { PUBLIC_BUCKETS } from '../routes/static';

/**
 * Pictures from a chapter for slides (the old app's chapterFigures): the
 * chapter's own figures (chapters.figures_metadata) first, then figures of
 * the chapter's bank questions. Only images in the public buckets the
 * Worker serves from R2 under /files/ are offered, as same-origin paths, so
 * the editor, the viewer and the PowerPoint export can all load them.
 */

export const MAX_FIGURES = 48;
const IMAGE = /\.(png|jpe?g|gif|webp)$/i;

/** A stored figure reference as a /files/<bucket>/<path> path, or null. */
export function figurePath(raw: unknown, defaultBucket?: string): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  const m =
    /^\/files\/([a-z0-9_-]+)\/([^?#]+)$/i.exec(s) ??
    /^https:\/\/[^/]+\/storage\/v1\/object\/(?:public|sign)\/([a-z0-9_-]+)\/([^?#]+)/i.exec(s) ??
    /^https:\/\/[^/]+\/files\/([a-z0-9_-]+)\/([^?#]+)$/i.exec(s) ??
    /^([a-z0-9_-]+)\/([^?#]+)$/i.exec(s);
  let bucket = m?.[1] ?? '';
  let rest = m?.[2] ?? '';
  if (!PUBLIC_BUCKETS.has(bucket) && defaultBucket && !/^[a-z]+:/i.test(s)) {
    bucket = defaultBucket;
    rest = s.replace(/^\/+/, '');
  }
  if (!PUBLIC_BUCKETS.has(bucket) || !rest || !IMAGE.test(rest)) return null;
  try {
    rest = decodeURIComponent(rest);
  } catch {
    return null;
  }
  if (rest.split('/').some((p) => p === '..' || p === '')) return null;
  return `/files/${bucket}/${rest.split('/').map(encodeURIComponent).join('/')}`;
}

const URL_KEYS = ['url', 'src', 'publicUrl', 'public_url', 'image_url', 'imageUrl'] as const;
const PATH_KEYS = ['storagePath', 'storage_path', 'path', 'file', 'key'] as const;
const CAPTION_KEYS = ['caption', 'alt', 'label', 'title', 'name', 'description'] as const;

/** Figures listed in a chapter's figures_metadata, whatever shape the old app stored. */
export function chapterFigureList(json: string | null): SlideFigure[] {
  if (!json) return [];
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  const list = Array.isArray(data)
    ? data
    : ((data as { figures?: unknown; images?: unknown } | null)?.figures ??
      (data as { images?: unknown } | null)?.images);
  if (!Array.isArray(list)) return [];
  return list.flatMap((item, i): SlideFigure[] => {
    const o = (typeof item === 'string' ? { url: item } : (item ?? {})) as Record<string, unknown>;
    const url =
      URL_KEYS.map((k) => figurePath(o[k])).find(Boolean) ??
      PATH_KEYS.map((k) => figurePath(o[k], 'chapters')).find(Boolean);
    if (!url) return [];
    const caption = CAPTION_KEYS.map((k) => o[k]).find((v) => typeof v === 'string' && v.trim());
    return [
      {
        url,
        caption: typeof caption === 'string' ? caption.trim().slice(0, 160) : `Figure ${i + 1}`,
        source: 'chapter',
      },
    ];
  });
}

/** The chapter's figures for slides, or null when the school cannot use the chapter. */
export async function slideFigures(
  db: TenantDb,
  schoolId: string,
  chapterId: string,
): Promise<SlideFigure[] | null> {
  const chapter = await bank(db, schoolId)
    .select(['c.id', 'c.figures_metadata'])
    .where('c.id', '=', chapterId)
    .executeTakeFirst();
  if (!chapter) return null;
  const rows = await bank(db, schoolId)
    .innerJoin('question_bank_neet as q', 'q.chapter_id', 'c.id')
    .select(['q.figure_url', 'q.source_figure_url', 'q.stem_image_urls', 'q.topic_tag'])
    .where('c.id', '=', chapterId)
    .where('q.retired_at', 'is', null)
    .where((eb) =>
      eb.or([
        eb('q.figure_url', 'is not', null),
        eb('q.source_figure_url', 'is not', null),
        eb('q.stem_image_urls', '!=', '{}'),
      ]),
    )
    .limit(150)
    .execute();
  const fromQuestions = rows.flatMap((r): SlideFigure[] => {
    let stems: unknown[] = [];
    try {
      stems = Object.values((JSON.parse(r.stem_image_urls) as Record<string, unknown>) ?? {});
    } catch {
      stems = [];
    }
    return [r.source_figure_url, r.figure_url, ...stems].flatMap((u) => {
      const url = figurePath(u);
      return url ? [{ url, caption: r.topic_tag ?? '', source: 'question' as const }] : [];
    });
  });
  const seen = new Set<string>();
  return [...chapterFigureList(chapter.figures_metadata), ...fromQuestions]
    .filter((f) => !seen.has(f.url) && seen.add(f.url))
    .slice(0, MAX_FIGURES);
}

/**
 * For a slide deck about a chapter: tells the model which of the chapter's
 * figures it may put on slides, one "Image:" line per slide.
 */
export async function withSlideFigures(
  turns: Turn[],
  db: TenantDb,
  schoolId: string,
  chapterId: string,
): Promise<void> {
  const figures = (await slideFigures(db, schoolId, chapterId))?.slice(0, 16) ?? [];
  const system = turns.find((t) => t.role === 'system');
  if (!system || figures.length === 0) return;
  const list = figures
    .map((f) => `- ${f.url}${f.caption ? ` (${f.caption.replace(/[\n()]/g, ' ')})` : ''}`)
    .join('\n');
  system.content += `\n\nTextbook figures from this chapter, already extracted. On a teaching slide that one supports, add one line "Image: " followed by its path, exactly as listed (for example "Image: ${figures[0]?.url}"). Use only these paths, at most one per slide, and leave the title, flow, table, mindmap and recap slides without one. Give that slide a short teaching title, not the caption. Never use any other picture, markdown image or web address:\n${list}`;
}
