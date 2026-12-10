import { kiwiApi } from '@/lib/kiwiApi';

export type B2cMockDatabase = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
};

export type B2cMockTest = {
  id: string;
  database_id: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  question_count: number;
  marks_correct: number;
  marks_wrong: number;
  marks_unattempted: number;
  access_tier: 'free' | 'paid';
  is_published: boolean;
  sort_order: number;
  slug: string;
};

export type B2cMockOption = {
  key: string;
  html: string;
  /** Original bank key before display shuffle (A–D). Used for scoring. */
  sourceKey?: string;
};

export type B2cMockQuestion = {
  id: string;
  sort_order: number;
  stem_html: string;
  options: B2cMockOption[];
  class_name?: string | null;
  subject_name?: string | null;
  chapter_name?: string | null;
};

export type B2cMockReport = {
  id: string;
  user_id: string;
  mock_test_id: string;
  started_at: string;
  submitted_at: string | null;
  duration_seconds: number | null;
  score: number | null;
  max_score: number | null;
  correct_count: number | null;
  wrong_count: number | null;
  unattempted_count: number | null;
  answers: Record<string, string>;
  status: 'in_progress' | 'submitted';
};

const DISPLAY_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

function normalizeOptions(raw: unknown): B2cMockOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const row = item as Record<string, unknown>;
      const key = String(row.key ?? row.id ?? '').trim();
      const html = String(row.html ?? row.text ?? row.label ?? '').trim();
      if (!key) return null;
      return { key, html };
    })
    .filter((x): x is B2cMockOption => Boolean(x));
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle of option bodies; re-label as A/B/C/D. Stable for a given seed. */
export function shuffleMockOptions(options: B2cMockOption[], seed: string): B2cMockOption[] {
  if (options.length <= 1) {
    return options.map((opt) => ({ ...opt, sourceKey: opt.sourceKey ?? opt.key }));
  }
  const rng = mulberry32(hashSeed(seed));
  const copy = options.map((opt) => ({ ...opt }));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.map((opt, i) => ({
    key: DISPLAY_KEYS[i] ?? String(i + 1),
    html: opt.html,
    sourceKey: opt.sourceKey ?? opt.key,
  }));
}

function mapQuestions(
  rows: Array<Record<string, unknown>>,
  shuffleSeed?: string | null,
): B2cMockQuestion[] {
  return rows.map((row) => {
    const id = String(row.id);
    const options = normalizeOptions(row.options);
    return {
      id,
      sort_order: Number(row.sort_order ?? 0),
      stem_html: String(row.stem_html ?? ''),
      options: shuffleSeed ? shuffleMockOptions(options, `${shuffleSeed}:${id}`) : options,
      class_name: row.class_name == null ? null : String(row.class_name),
      subject_name: row.subject_name == null ? null : String(row.subject_name),
      chapter_name: row.chapter_name == null ? null : String(row.chapter_name),
    };
  });
}

export async function listB2cMockDatabases(): Promise<B2cMockDatabase[]> {
  return kiwiApi<B2cMockDatabase[]>('/api/public/mock-databases');
}

export async function getB2cMockDatabaseBySlug(slug: string): Promise<B2cMockDatabase | null> {
  return kiwiApi<B2cMockDatabase | null>(`/api/public/mock-databases/${encodeURIComponent(slug)}`);
}

export async function listB2cMockTests(databaseId: string): Promise<B2cMockTest[]> {
  return kiwiApi<B2cMockTest[]>(
    `/api/public/mock-databases/${encodeURIComponent(databaseId)}/tests`,
  );
}

/** Resolve by UUID or SEO slug (published only). */
export async function getB2cMockTest(idOrSlug: string): Promise<B2cMockTest | null> {
  const key = idOrSlug.trim();
  if (!key) return null;
  return kiwiApi<B2cMockTest | null>(`/api/public/mock-tests/${encodeURIComponent(key)}`);
}

export async function loadB2cPreviewQuestions(
  testId: string,
  shuffleSeed?: string | null,
): Promise<B2cMockQuestion[]> {
  const data = await kiwiApi<Array<Record<string, unknown>>>(
    `/api/public/mock-tests/${encodeURIComponent(testId)}/preview`,
  );
  return mapQuestions(data, shuffleSeed);
}

export async function loadB2cFullQuestions(
  testId: string,
  shuffleSeed?: string | null,
): Promise<B2cMockQuestion[]> {
  const data = await kiwiApi<Array<Record<string, unknown>>>(
    `/api/content/mock-tests/${encodeURIComponent(testId)}/questions`,
  );
  return mapQuestions(data, shuffleSeed);
}

export async function submitB2cMockAttempt(params: {
  testId: string;
  answers: Record<string, string>;
  startedAt: string;
  durationSeconds: number;
}): Promise<B2cMockReport> {
  const row = await kiwiApi<Record<string, unknown>>(
    `/api/content/mock-tests/${encodeURIComponent(params.testId)}/attempts`,
    {
      method: 'POST',
      body: JSON.stringify({
        answers: params.answers,
        startedAt: params.startedAt,
        durationSeconds: params.durationSeconds,
      }),
    },
  );
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    mock_test_id: String(row.mock_test_id),
    started_at: String(row.started_at),
    submitted_at: row.submitted_at ? String(row.submitted_at) : null,
    duration_seconds: row.duration_seconds == null ? null : Number(row.duration_seconds),
    score: row.score == null ? null : Number(row.score),
    max_score: row.max_score == null ? null : Number(row.max_score),
    correct_count: row.correct_count == null ? null : Number(row.correct_count),
    wrong_count: row.wrong_count == null ? null : Number(row.wrong_count),
    unattempted_count: row.unattempted_count == null ? null : Number(row.unattempted_count),
    answers: (row.answers as Record<string, string>) ?? {},
    status: (row.status as 'in_progress' | 'submitted') ?? 'submitted',
  };
}
