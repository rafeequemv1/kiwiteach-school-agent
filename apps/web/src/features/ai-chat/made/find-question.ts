/**
 * The question a search means: its number on the paper, or the next one after
 * `after` whose text or options hold the words (round to the start again).
 */
export function findQuestion(
  questions: readonly { id: string; questionText: string; options: readonly string[] }[],
  search: string,
  after: string | null = null,
): string | null {
  const words = search.trim().toLowerCase();
  if (!words) return null;
  const number = /^q?\s*(\d{1,3})\.?$/.exec(words);
  if (number) return questions[Number(number[1]) - 1]?.id ?? null;
  const from = questions.findIndex((q) => q.id === after) + 1;
  const round = [...questions.slice(from), ...questions.slice(0, from)];
  const hit = round.find((q) =>
    [q.questionText, ...q.options].some((text) => text.toLowerCase().includes(words)),
  );
  return hit?.id ?? null;
}
