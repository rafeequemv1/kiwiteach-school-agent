import { BlueprintSpec } from '@kiwiteach/shared';
import { log } from '../log';

/**
 * Exam blueprints (the old app's exam paper profiles): reading the stored
 * rows, and turning one into chapter counts for a collection, as the old
 * expandExamPaperProfile.ts did.
 */

export interface BlueprintRow {
  id: string;
  name: string;
  description: string | null;
  spec: string;
  sort_order: number;
}

/** A stored blueprint as the contract's Blueprint, or null if its spec is broken. */
export function toBlueprint(row: BlueprintRow) {
  let raw: unknown;
  try {
    raw = JSON.parse(row.spec);
  } catch {
    raw = null;
  }
  const spec = BlueprintSpec.safeParse(raw);
  if (!spec.success) {
    log('warn', 'blueprint spec is invalid', { blueprintId: row.id });
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    spec: spec.data,
    totalQuestions: spec.data.subjects.reduce((n, s) => n + s.count, 0),
    sortOrder: row.sort_order,
  };
}

export interface ExpandChapter {
  id: string;
  name: string;
  subject_name: string | null;
  class_name: string | null;
  biology_branch: string | null;
  chapter_number: number | null;
  questionCount: number;
}

const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Botany and Zoology are also Biology chapters of that branch; Biology takes both. */
function subjectMatches(subject: string, ch: ExpandChapter) {
  const want = norm(subject);
  const has = norm(ch.subject_name);
  if (want === has) return true;
  if ((want === 'botany' || want === 'zoology') && has === 'biology') {
    return norm(ch.biology_branch) === want;
  }
  return want === 'biology' && (has === 'botany' || has === 'zoology');
}

/**
 * Splits `total` over `weights` by largest remainder, never giving an item
 * more than its cap; what no item can take is left out.
 */
export function share(total: number, weights: readonly number[], caps: readonly number[]) {
  const items = weights.map((weight, i) => ({ weight, cap: caps[i] ?? 0, got: 0 }));
  let left = total;
  for (let round = 0; round < 20 && left > 0; round++) {
    const open = items.filter((it) => it.weight > 0 && it.got < it.cap);
    const sum = open.reduce((a, it) => a + it.weight, 0);
    if (sum === 0) break;
    const shares = open.map((it) => {
      const exact = (it.weight / sum) * left;
      return { it, add: Math.min(Math.floor(exact), it.cap - it.got), rest: exact % 1 };
    });
    let given = shares.reduce((a, s) => a + s.add, 0);
    for (const s of [...shares].sort((a, b) => b.rest - a.rest)) {
      if (given >= left) break;
      if (s.it.got + s.add < s.it.cap) {
        s.add += 1;
        given += 1;
      }
    }
    if (given === 0) break;
    for (const s of shares) s.it.got += s.add;
    left -= given;
  }
  return items.map((it) => it.got);
}

/** Chapter counts for one collection's chapters, subject by subject. */
export function expandBlueprint(spec: BlueprintSpec, chapters: readonly ExpandChapter[]) {
  const picks: {
    chapterId: string;
    chapterName: string;
    subjectName: string | null;
    className: string | null;
    count: number;
    questionCount: number;
  }[] = [];
  const missingSubjects: string[] = [];
  const used = new Set<string>();
  for (const subject of spec.subjects) {
    const weightOf = new Map((subject.chapters ?? []).map((c) => [norm(c.name), c.weight]));
    const list = chapters
      .filter(
        (ch) =>
          !used.has(ch.id) &&
          subjectMatches(subject.subject, ch) &&
          (!subject.className || norm(ch.class_name).includes(norm(subject.className))),
      )
      .sort(
        (a, b) =>
          norm(a.class_name).localeCompare(norm(b.class_name)) ||
          (a.chapter_number ?? 9999) - (b.chapter_number ?? 9999) ||
          a.name.localeCompare(b.name),
      );
    const weights = list.map((ch) =>
      ch.questionCount > 0 ? (weightOf.get(norm(ch.name)) ?? 1) : 0,
    );
    if (weights.every((w) => w === 0)) {
      missingSubjects.push(subject.subject);
      continue;
    }
    const counts = share(
      subject.count,
      weights,
      list.map((ch) => Math.min(100, ch.questionCount)),
    );
    list.forEach((ch, i) => {
      const count = counts[i] ?? 0;
      if (count === 0) return;
      used.add(ch.id);
      picks.push({
        chapterId: ch.id,
        chapterName: ch.name,
        subjectName: ch.subject_name,
        className: ch.class_name,
        count,
        questionCount: ch.questionCount,
      });
    });
  }
  return { picks, missingSubjects };
}
