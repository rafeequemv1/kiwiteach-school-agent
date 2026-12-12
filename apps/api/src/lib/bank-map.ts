import type { BankMapKind, BankMapMix, BankMapNode } from '@kiwiteach/shared';

/**
 * Builds the question-bank mind map from counted rows: one row per chapter,
 * topic and difficulty. Subjects, classes and chapters keep the bank's order
 * (class, subject, chapter number); topics are sorted by count. A chapter's
 * untagged questions get a topic node with an empty label only when it has
 * tagged ones too. Empty labels are for the app to name ("Other").
 */

export interface MapRow {
  chapterId: string;
  chapterName: string;
  chapterNumber: number | null;
  subjectName: string | null;
  className: string | null;
  topic: string | null;
  difficulty: string | null;
  n: number;
}

const emptyMix = (): BankMapMix => ({ easy: 0, medium: 0, hard: 0, other: 0 });

function add(mix: BankMapMix, difficulty: string | null, n: number) {
  const d = difficulty?.toLowerCase();
  if (d === 'easy' || d === 'medium' || d === 'hard') mix[d] += n;
  else mix.other += n;
}

function node(id: string, kind: BankMapKind, label: string, chapterId?: string): BankMapNode {
  return { id, kind, label, count: 0, mix: emptyMix(), chapterId, children: [] };
}

function child(parent: BankMapNode, id: string, make: () => BankMapNode): BankMapNode {
  let found = parent.children.find((c) => c.id === id);
  if (!found) {
    found = make();
    parent.children.push(found);
  }
  return found;
}

export function buildBankMap(
  collection: { id: string; name: string },
  rows: readonly MapRow[],
): BankMapNode {
  const root = node(collection.id, 'collection', collection.name);
  const sorted = [...rows].sort(
    (a, b) =>
      (a.subjectName ?? '￿').localeCompare(b.subjectName ?? '￿') ||
      (a.className ?? '￿').localeCompare(b.className ?? '￿', undefined, {
        numeric: true,
      }) ||
      (a.chapterNumber ?? 9999) - (b.chapterNumber ?? 9999) ||
      a.chapterName.localeCompare(b.chapterName),
  );
  for (const r of sorted) {
    const subjectKey = `s:${r.subjectName ?? ''}`;
    const subject = child(root, subjectKey, () => node(subjectKey, 'subject', r.subjectName ?? ''));
    const classKey = `${subjectKey}|c:${r.className ?? ''}`;
    const klass = child(subject, classKey, () => node(classKey, 'class', r.className ?? ''));
    const chapter = child(klass, r.chapterId, () =>
      node(r.chapterId, 'chapter', r.chapterName, r.chapterId),
    );
    const topicKey = `${r.chapterId}|t:${r.topic ?? ''}`;
    const topic = child(chapter, topicKey, () =>
      node(topicKey, 'topic', r.topic ?? '', r.chapterId),
    );
    for (const n of [root, subject, klass, chapter, topic]) {
      n.count += r.n;
      add(n.mix, r.difficulty, r.n);
    }
  }
  for (const subject of root.children) {
    for (const klass of subject.children) {
      for (const chapter of klass.children) {
        const tagged = chapter.children.filter((t) => t.label !== '' && t.count > 0);
        chapter.children = tagged.length === 0 ? [] : chapter.children.filter((t) => t.count > 0);
        chapter.children.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
      }
    }
  }
  return root;
}
