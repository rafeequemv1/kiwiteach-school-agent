import type { EnrichField, QuestionGap } from '@kiwiteach/shared';
import { type RawBuilder, sql } from 'kysely';

/**
 * What a bank question lacks, as SQL conditions on `question_bank_neet as q`
 * (the operator question table's gap filters and bulk enrichment's "blank"
 * fields). The "chapter" gap needs the chapters join and is handled there.
 */

/** visual_type values that mean the question needs a picture (as the old app). */
export const FIGURE_VISUAL_TYPES = [
  'figure',
  'stem_image',
  'option_images',
  'diagram',
  'option_board',
] as const;

const hasOptions = sql<boolean>`(q.options is not null and q.options not in ('', '[]', 'null'))`;

const CONDITIONS: Record<Exclude<QuestionGap, 'chapter'>, RawBuilder<boolean>> = {
  explanation: sql<boolean>`(q.explanation is null or trim(q.explanation) = '')`,
  difficulty: sql<boolean>`(q.difficulty is null or trim(q.difficulty) = '')`,
  topic: sql<boolean>`(q.topic_tag is null or trim(q.topic_tag) = '')`,
  figure: sql<boolean>`(q.visual_type in (${sql.join(FIGURE_VISUAL_TYPES.map((v) => sql.lit(v)))})
    and (q.figure_url is null or q.figure_url = '')
    and q.stem_image_urls in ('{}', '[]') and q.option_image_urls in ('{}', '[]'))`,
  answer: sql<boolean>`(q.correct_index is null and ${hasOptions})`,
  rating: sql<boolean>`(q.quality_rating is null)`,
  time: sql<boolean>`(q.time_to_solve is null)`,
};

export function gapCondition(gap: Exclude<QuestionGap, 'chapter'>): RawBuilder<boolean> {
  return CONDITIONS[gap];
}

/** True when any of these enrichment fields is blank on the question. */
export function anyBlank(fields: readonly EnrichField[]): RawBuilder<boolean> {
  const parts = fields.map((f) => CONDITIONS[f]);
  return sql<boolean>`(${sql.join(parts, sql` or `)})`;
}
