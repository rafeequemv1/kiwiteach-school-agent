import type { DIFFICULTIES, STYLE_KINDS, TestChapterPick } from '@kiwiteach/shared';

/** The creator's mixes: percentages for the whole paper, split into each chapter's counts. */

export type Difficulty = (typeof DIFFICULTIES)[number];
export type Style = (typeof STYLE_KINDS)[number];
export type Mix<K extends string> = Partial<Record<K, number>>;

export interface PaperMix {
  /** Percent at each difficulty; null leaves difficulty free. */
  difficulty: Mix<Difficulty> | null;
  /** Percent in each style; null leaves style free. */
  styles: Mix<Style> | null;
  /** Figure questions in the whole paper; null leaves figures free. */
  figures: number | null;
}

/** A chapter's own counts, overriding the paper's mix. */
export interface ChapterMix {
  difficulty: Mix<Difficulty>;
  styles: Mix<Style>;
  figures: number | null;
}

/** Largest-remainder split of `total` by `weights`; zero weights get nothing. */
export function splitByWeight(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + Math.max(0, b), 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (Math.max(0, w) / sum) * total);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, rest: x % 1 })).sort((a, b) => b.rest - a.rest);
  for (const { i } of order) {
    if (left <= 0) break;
    out[i] = (out[i] ?? 0) + 1;
    left--;
  }
  return out;
}

/** Percentages of `count` questions as counts; the unasked share stays free. */
export function percentToCounts<K extends string>(count: number, mix: Mix<K>): Mix<K> {
  const keys = Object.keys(mix) as K[];
  const percents = keys.map((k) => mix[k] ?? 0);
  const asked = Math.min(
    100,
    percents.reduce((a, b) => a + b, 0),
  );
  const counts = splitByWeight(Math.round((count * asked) / 100), percents);
  return Object.fromEntries(keys.map((k, i) => [k, counts[i] ?? 0])) as Mix<K>;
}

const nonZero = <K extends string>(mix: Mix<K>): Mix<K> | undefined => {
  const kept = Object.entries(mix).filter(([, v]) => (v as number) > 0);
  return kept.length > 0 ? (Object.fromEntries(kept) as Mix<K>) : undefined;
};

/** Each chapter's pick for the API, from its count, topics, own mix or the paper's. */
export function chapterPicks(
  rows: { chapterId: string; count: number; topics: string[]; mix: ChapterMix | null }[],
  paper: PaperMix,
): TestChapterPick[] {
  const figures =
    paper.figures === null
      ? rows.map(() => null)
      : splitByWeight(
          Math.min(
            paper.figures,
            rows.reduce((a, r) => a + r.count, 0),
          ),
          rows.map((r) => r.count),
        );
  return rows.map((r, i) => {
    const own = r.mix;
    const difficultyMix = own
      ? nonZero(own.difficulty)
      : paper.difficulty && nonZero(percentToCounts(r.count, paper.difficulty));
    const styleMix = own
      ? nonZero(own.styles)
      : paper.styles && nonZero(percentToCounts(r.count, paper.styles));
    const figureCount = own ? own.figures : figures[i];
    return {
      chapterId: r.chapterId,
      count: r.count,
      ...(r.topics.length > 0 && { topics: r.topics }),
      ...(difficultyMix && { difficultyMix }),
      ...(styleMix && { styleMix }),
      ...(figureCount !== null &&
        figureCount !== undefined && { figureCount: Math.min(figureCount, r.count) }),
    };
  });
}
