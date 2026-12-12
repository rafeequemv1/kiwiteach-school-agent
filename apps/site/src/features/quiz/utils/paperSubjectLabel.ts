/** Aligns with `chapters.biology_branch` in the content tables (D1). */
export type BiologyBranch = 'botany' | 'zoology';

type PaperQuestionLike = {
  id?: string | number | null;
  originalId?: string | number | null;
  sourceSubjectName?: string | null;
  sourceBiologyBranch?: BiologyBranch | null;
  sourceChapterId?: string | null;
  sourceChapterName?: string | null;
};

type PaperChapterLike = {
  id: string;
  subjectName?: string | null;
  biology_branch?: BiologyBranch | null;
};

/** Key for grouping questions that share a chapter when building syllabus tallies. */
function syllabusChapterKey(question: PaperQuestionLike): string | null {
  const id = question.sourceChapterId && String(question.sourceChapterId).trim();
  if (id) return `id:${id}`;
  const name = question.sourceChapterName && String(question.sourceChapterName).trim();
  if (name) return `name:${name}`;
  return null;
}

export function isBiologySubjectName(name: string | null | undefined): boolean {
  if (!name) return false;
  const n = name.trim().toLowerCase();
  return n === 'biology' || n === 'bio' || n.includes('biology');
}

/**
 * Persist / display subject for NEET bank rows: never store bare "Biology".
 * Prefer chapter Botany/Zoology (or biology_branch). Physics/Chemistry unchanged.
 */
export function resolveNeetBankSubjectName(
  subjectName: string | null | undefined,
  biologyBranch?: BiologyBranch | null,
): string | null {
  const raw = ((subjectName && String(subjectName).trim()) || '')
    .replace(/\s*\(untagged\)\s*/gi, '')
    .trim();
  const n = raw.toLowerCase();
  if (n === 'botany' || biologyBranch === 'botany') return 'Botany';
  if (n === 'zoology' || biologyBranch === 'zoology') return 'Zoology';
  if (isBiologySubjectName(raw)) {
    // Must not persist "Biology" — branch required; default refuse as null so callers use chapter.
    return null;
  }
  return raw || null;
}

/**
 * Section title for test paper / creator: Biology is never shown as one bucket —
 * use Botany or Zoology. Never emit "General" as a NEET paper section.
 */
export function paperSubjectSectionLabel(
  subjectName: string | null | undefined,
  biologyBranch: BiologyBranch | null | undefined,
): string {
  const resolved = resolveNeetBankSubjectName(subjectName, biologyBranch);
  if (resolved === 'Botany' || resolved === 'Zoology') return resolved;
  if (resolved && !isWeakSyllabusSubjectLabel(resolved)) return resolved;
  if (biologyBranch === 'botany') return 'Botany';
  if (biologyBranch === 'zoology') return 'Zoology';
  // Untagged / missing — callers should fall back to chapter inference; do not label GENERAL.
  return '';
}

/** NEET-style section order on the paper. */
export const SECTION_SORT_ORDER: string[] = ['Physics', 'Chemistry', 'Botany', 'Zoology'];

/** True when a section label must not appear as PART / cover / tally bucket. */
export function isSuppressedPaperSection(label: string | null | undefined): boolean {
  if (!label) return true;
  const n = String(label).trim().toLowerCase();
  return !n || n === 'general' || n === 'unknown';
}

export function comparePaperSubjectSections(a: string, b: string): number {
  const ia = SECTION_SORT_ORDER.indexOf(a);
  const ib = SECTION_SORT_ORDER.indexOf(b);
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return a.localeCompare(b);
}

/**
 * Infer Physics/Chemistry/Botany/Zoology from common Plus-One / NEET chapter titles
 * when sourceSubjectName is empty or a weak placeholder.
 */
export function inferSubjectFromChapterName(chapterName: string | null | undefined): string | null {
  const n = ((chapterName && String(chapterName).trim()) || '').toLowerCase();
  if (!n) return null;
  if (
    n.includes('redox') ||
    n.includes('some basic concepts') ||
    n.includes('basic concepts of chemistry') ||
    n.includes('chemical bonding') ||
    (n.includes('thermodynamics') && n.includes('chemical')) ||
    n.includes('equilibrium') ||
    n.includes('organic') ||
    n.includes('hydrocarbon') ||
    n.includes('periodic') ||
    n.includes('structure of atom') ||
    n.includes('states of matter')
  ) {
    return 'Chemistry';
  }
  if (
    n.includes('motion') ||
    n.includes('units') ||
    n.includes('measurement') ||
    n.includes('kinematics') ||
    n.includes('laws of motion') ||
    n.includes('work, energy') ||
    n.includes('gravitation') ||
    n.includes('thermal properties') ||
    n.includes('oscillation') ||
    n.includes('waves') ||
    n.includes('electrostat') ||
    n.includes('current electricity') ||
    n.includes('magnet') ||
    n.includes('optics') ||
    n.includes('dual nature') ||
    n.includes('atoms') ||
    n.includes('nuclei') ||
    n.includes('semiconductor')
  ) {
    return 'Physics';
  }
  if (
    n.includes('biological classification') ||
    n.includes('plant kingdom') ||
    n.includes('morphology of flowering') ||
    n.includes('anatomy of flowering') ||
    n.includes('cell cycle') ||
    n.includes('photosynthesis') ||
    n.includes('respiration in plants') ||
    n.includes('plant growth') ||
    n.includes('reproduction in organisms') ||
    n.includes('sexual reproduction in flowering') ||
    n.includes('strategies for enhancement') ||
    n.includes('microbes in human welfare') ||
    n.includes('organism and population') ||
    n.includes('ecosystem') ||
    n.includes('biodiversity') ||
    n.includes('environmental issues')
  ) {
    return 'Botany';
  }
  if (
    n.includes('breathing') ||
    n.includes('locomotion') ||
    n.includes('neural') ||
    n.includes('animal kingdom') ||
    n.includes('structural organisation') ||
    n.includes('biomolecules') ||
    n.includes('digestion') ||
    n.includes('body fluids') ||
    n.includes('excretory') ||
    n.includes('chemical coordination') ||
    n.includes('reproduction') ||
    n.includes('human health') ||
    n.includes('evolution') ||
    n.includes('biotechnology')
  ) {
    return 'Zoology';
  }
  return null;
}

export function resolvePaperQuestionSection(
  question: PaperQuestionLike,
  chapters: PaperChapterLike[] | undefined,
): string {
  const chapterById = new Map<string, PaperChapterLike>();
  for (const chapter of chapters ?? []) {
    if (chapter?.id) chapterById.set(chapter.id, chapter);
  }
  const fromConfig = question.sourceChapterId
    ? chapterById.get(question.sourceChapterId)
    : undefined;
  // Prefer chapter config subject when present — prevents stale question.sourceSubjectName
  // (e.g. Chemistry bank rows still tagged Physics) from landing under the wrong PART.
  const rawSubject =
    (fromConfig?.subjectName && String(fromConfig.subjectName).trim()) ||
    question.sourceSubjectName;
  const branch =
    question.sourceBiologyBranch === 'botany' || question.sourceBiologyBranch === 'zoology'
      ? question.sourceBiologyBranch
      : fromConfig?.biology_branch === 'botany' || fromConfig?.biology_branch === 'zoology'
        ? fromConfig.biology_branch
        : null;
  const labeled = paperSubjectSectionLabel(rawSubject, branch);
  if (labeled && !isSuppressedPaperSection(labeled)) return labeled;
  const fromChapterName = inferSubjectFromChapterName(question.sourceChapterName);
  if (fromChapterName) return fromChapterName;
  // Last resort: still never surface "General" as a PART label.
  return '';
}

/** Config placeholders used when rebuilding chapters from questions — not real subjects. */
function isWeakSyllabusSubjectLabel(label: string | null | undefined): boolean {
  if (!label) return true;
  const n = String(label).trim().toLowerCase();
  return !n || n === 'general' || n === 'unknown' || n === 'biology' || n === 'bio';
}

/**
 * Canonical chapter → subject for syllabus / cover tallies only.
 * Does not change print PART ordering (which may intentionally keep a mismatched
 * `sourceSubjectName` so subject-sorted question numbers stay stable).
 *
 * Priority: majority non-empty sourceSubjectName among questions sharing that
 * chapter → chapters[] config subjectName (ignoring Unknown/General) → per-question.
 * Majority wins so Chemistry-tagged Motion print slots still tally under Physics.
 */
export function buildSyllabusChapterSubjectMap(
  questions: PaperQuestionLike[],
  chapters?: PaperChapterLike[],
): Map<string, string> {
  const chapterById = new Map<string, PaperChapterLike>();
  for (const chapter of chapters ?? []) {
    if (chapter?.id) chapterById.set(chapter.id, chapter);
  }

  const voteCounts = new Map<string, Map<string, number>>();
  for (const q of questions) {
    const key = syllabusChapterKey(q);
    if (!key) continue;
    const raw = (q.sourceSubjectName && String(q.sourceSubjectName).trim()) || '';
    if (!raw) continue;
    const label = paperSubjectSectionLabel(
      raw,
      q.sourceBiologyBranch === 'botany' || q.sourceBiologyBranch === 'zoology'
        ? q.sourceBiologyBranch
        : null,
    );
    if (isWeakSyllabusSubjectLabel(label)) continue;
    let votes = voteCounts.get(key);
    if (!votes) {
      votes = new Map();
      voteCounts.set(key, votes);
    }
    votes.set(label, (votes.get(label) || 0) + 1);
  }

  const out = new Map<string, string>();
  const keys = new Set<string>([...voteCounts.keys()]);
  for (const chapter of chapters ?? []) {
    if (chapter?.id) keys.add(`id:${chapter.id}`);
  }
  for (const q of questions) {
    const key = syllabusChapterKey(q);
    if (key) keys.add(key);
  }

  for (const key of keys) {
    const votes = voteCounts.get(key);
    if (votes && votes.size > 0) {
      let best = '';
      let bestN = -1;
      for (const [label, n] of votes) {
        if (n > bestN || (n === bestN && label.localeCompare(best) < 0)) {
          best = label;
          bestN = n;
        }
      }
      if (best) {
        out.set(key, best);
        continue;
      }
    }
    if (key.startsWith('id:')) {
      const id = key.slice(3);
      const fromConfig = chapterById.get(id);
      const cfgSub = fromConfig?.subjectName && String(fromConfig.subjectName).trim();
      if (cfgSub) {
        const cfgLabel = paperSubjectSectionLabel(
          cfgSub,
          fromConfig?.biology_branch === 'botany' || fromConfig?.biology_branch === 'zoology'
            ? fromConfig.biology_branch
            : null,
        );
        if (!isWeakSyllabusSubjectLabel(cfgLabel)) {
          out.set(key, cfgLabel);
        }
      }
    }
  }
  return out;
}

/**
 * Subject bucket for syllabus coverage display only.
 * Print PART headers / numbering must keep using `resolvePaperQuestionSection`.
 */
export function resolveSyllabusQuestionSection(
  question: PaperQuestionLike,
  syllabusChapterSubjects: Map<string, string> | undefined,
  chapters?: PaperChapterLike[],
): string {
  const key = syllabusChapterKey(question);
  const syllabusSubject = key ? syllabusChapterSubjects?.get(key) : undefined;
  if (syllabusSubject !== undefined) {
    return syllabusSubject;
  }
  return resolvePaperQuestionSection(question, chapters);
}

export function sortQuestionsByPaperSection<T extends PaperQuestionLike>(
  questions: T[],
  chapters?: PaperChapterLike[],
): T[] {
  return [...questions].sort((a, b) => {
    const bySection = comparePaperSubjectSections(
      resolvePaperQuestionSection(a, chapters),
      resolvePaperQuestionSection(b, chapters),
    );
    if (bySection !== 0) return bySection;
    return 0;
  });
}

/** Display line for chapter rows (picker / lists): never "Biology" alone when branch is known. */
export function paperChapterSubjectLine(
  subjectName: string | null | undefined,
  biologyBranch: BiologyBranch | null | undefined,
): string {
  const labeled = paperSubjectSectionLabel(subjectName, biologyBranch);
  return labeled || '—';
}
