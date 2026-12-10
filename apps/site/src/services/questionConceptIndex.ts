/**
 * concept_index: how many concepts are needed to answer a bank question (NEET-style).
 * 1 = single concept (default for Plus 1 / Plus 2); 2–3 multi-concept; max 4.
 */

export type ConceptIndex = 1 | 2 | 3 | 4;

export const CONCEPT_INDEX_MIN = 1;
export const CONCEPT_INDEX_MAX = 4;
export const DEFAULT_CONCEPT_INDEX: ConceptIndex = 1;

export type ConceptIndexMix = {
  one: number;
  two: number;
  three: number;
};

export function normalizeConceptIndex(raw: unknown): ConceptIndex {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_CONCEPT_INDEX;
  if (n <= 1) return 1;
  if (n === 2) return 2;
  if (n === 3) return 3;
  return 4;
}

export function parseMaxConceptIndex(raw: unknown): ConceptIndex | null {
  if (raw == null || raw === '' || raw === 'all' || raw === 'any') return null;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < 1) return null;
  return normalizeConceptIndex(n);
}

export function parseConceptIndexMix(raw: unknown): ConceptIndexMix | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const one = Number(o.one ?? o['1'] ?? 0);
  const two = Number(o.two ?? o['2'] ?? 0);
  const three = Number(o.three ?? o['3'] ?? 0);
  if (![one, two, three].some((n) => n > 0)) return null;
  return {
    one: Math.max(0, one),
    two: Math.max(0, two),
    three: Math.max(0, three),
  };
}

export const CONCEPT_INDEX_LABELS: Record<ConceptIndex, string> = {
  1: '1 concept',
  2: '2 concepts',
  3: '3 concepts',
  4: '4 concepts',
};
