/** Related keywords / very close subtopics. Not a copy of the primary `topic_tag`. */

const MAX_TAG_LEN = 80;
const MAX_TAGS = 5;

function parseTagList(tags: unknown, push: (raw: unknown) => void) {
  if (Array.isArray(tags)) {
    tags.forEach(push);
    return;
  }
  if (typeof tags !== 'string') return;
  try {
    const parsed = JSON.parse(tags);
    if (Array.isArray(parsed)) {
      parsed.forEach(push);
      return;
    }
  } catch {
    /* comma-separated fallback */
  }
  tags
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach(push);
}

export function normalizeQuestionTags(
  tags: unknown,
  topicTag?: string | null
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const skip = String(topicTag || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
  const push = (raw: unknown) => {
    const t = String(raw || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, MAX_TAG_LEN);
    const key = t.toLowerCase();
    if (!t || seen.has(key)) return;
    if (skip && key === skip) return;
    seen.add(key);
    out.push(t);
  };
  parseTagList(tags, push);
  return out.slice(0, MAX_TAGS);
}

export function primaryTopicTag(tags: unknown, topicTag?: string | null): string {
  const direct = String(topicTag || '').trim();
  if (direct) return direct;
  return normalizeQuestionTags(tags)[0] || '';
}

export function formatQuestionTagsDisplay(tags: unknown, topicTag?: string | null): string {
  return normalizeQuestionTags(tags, topicTag).join(', ');
}
