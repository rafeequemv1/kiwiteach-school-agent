/**
 * Picks the parts of a chapter's text most related to a question, numbered
 * [C1], [C2]… for the model to cite. Plain word overlap: cheap, predictable,
 * and good enough for a chapter of a textbook.
 */

const STOP = new Set(
  'about above after again also because been before being below between both could does doing during each from further have having here into itself just more most only other ought same should some such than that their them then there these they this those through under until very were what when where which while whom will with would your explain please write give make question questions chapter class students'.split(
    ' ',
  ),
);

const words = (text: string) =>
  (text.toLowerCase().match(/[a-z][a-z0-9-]{3,}/g) ?? []).filter((w) => !STOP.has(w));

/** Splits text into passages of about `size` characters, on paragraph or sentence breaks. */
export function passages(text: string, size = 700): string[] {
  const parts = text
    .replace(/\r/g, '')
    .split(/\n\s*\n|(?<=[.?!])\s+(?=[A-Z])/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const out: string[] = [];
  let current = '';
  for (const part of parts) {
    if (current && current.length + part.length + 1 > size) {
      out.push(current);
      current = '';
    }
    current = current ? `${current} ${part}` : part;
    while (current.length > size * 1.5) {
      out.push(current.slice(0, size));
      current = current.slice(size);
    }
  }
  if (current) out.push(current);
  return out;
}

/**
 * The passages that share the most words with the question, kept in chapter
 * order, within `budget` characters. The chapter's opening is kept when there
 * is room, as it usually says what the chapter covers.
 */
export function pickPassages(text: string, question: string, budget = 9000, size = 700): string[] {
  const all = passages(text, size);
  const wanted = new Set(words(question));
  const scored = all.map((p, i) => {
    const seen = new Set(words(p));
    let score = 0;
    for (const w of wanted) if (seen.has(w)) score++;
    return { i, score: i === 0 ? score + 0.5 : score };
  });
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  const chosen: number[] = [];
  let used = 0;
  for (const { i } of scored) {
    const len = all[i]?.length ?? 0;
    if (used + len > budget) continue;
    chosen.push(i);
    used += len;
  }
  return chosen.sort((a, b) => a - b).map((i) => all[i] ?? '');
}
