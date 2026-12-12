import type { StepHint, ToolStep } from '@kiwiteach/shared';

/**
 * What a tool call asked for, shown while it runs ("Picking 10 questions",
 * "Looking up chapters · optics"). Only counts and the model's own short
 * search words or names: the app turns it into a label.
 */

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

const sumCounts = (list: unknown) =>
  Array.isArray(list)
    ? list.reduce((n: number, c) => n + num((c as { count?: unknown } | null)?.count), 0)
    : 0;

const text = (v: unknown) =>
  typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim().slice(0, 120) : null;

export function stepHint(name: ToolStep['name'], args: Record<string, unknown>): StepHint | null {
  let count = 0;
  if (name === 'create_class_test') count = sumCounts(args.chapters);
  else if (name === 'edit_class_test') count = sumCounts(args.add);
  else if (name === 'add_students') {
    count =
      (Array.isArray(args.students) ? args.students.length : 0) +
      (Array.isArray(args.studentIds) ? args.studentIds.length : 0);
  }
  const detail =
    name === 'mcp_call'
      ? null
      : (text(args.query) ??
        text(args.topic) ??
        text(args.subject) ??
        text(args.name) ??
        text(args.className) ??
        text(args.date));
  if (!count && !detail) return null;
  return { count: count || null, detail };
}
