import type { AgentToolName, MadeResult, MessageMeta } from '@kiwiteach/shared';
import type { MessageKey } from '../../../i18n';

/**
 * Follow-up chips under the last answer, chosen by rule from what the answer
 * did (the old app's suggestion chips): no model call, so they cost nothing.
 * Each chip's text is sent as the next question.
 */

type Chip = Extract<MessageKey, `chips.${string}`>;

const BY_TOOL: [AgentToolName[], Chip[]][] = [
  [
    ['class_summary', 'topic_accuracy'],
    ['chips.weakTopics', 'chips.weakestStudents', 'chips.revisionTest'],
  ],
  [
    ['student_summary', 'list_students', 'list_classes'],
    ['chips.classReport', 'chips.weakTopics'],
  ],
  [['exam_calendar'], ['chips.scheduleTest', 'chips.publishExam']],
  [['list_online_exams'], ['chips.publishExam', 'chips.classReport']],
  [
    ['list_class_tests', 'get_class_test'],
    ['chips.publishExam', 'chips.makeTest20'],
  ],
  [
    ['search_questions', 'list_chapters'],
    ['chips.makeTest20', 'chips.mixTest', 'chips.hardOnly'],
  ],
];

export function suggestionsFor(
  meta: MessageMeta | null,
  /** What this answer's approved cards made. */
  made: MadeResult[],
  /** Some approval card of this answer is still waiting. */
  waiting: boolean,
): Chip[] {
  if (waiting) return [];
  if (made.some((m) => m.kind === 'class_test')) {
    return ['chips.publishTest', 'chips.harderVersion', 'chips.showTests'];
  }
  if (made.some((m) => m.kind === 'online_exam')) return ['chips.calendar', 'chips.classReport'];
  if (made.some((m) => m.kind === 'scheduled_test')) return ['chips.calendar', 'chips.publishExam'];
  const used = new Set((meta?.steps ?? []).filter((s) => s.ok).map((s) => s.name));
  for (const [tools, chips] of BY_TOOL) {
    if (tools.some((name) => used.has(name))) return chips.slice(0, 3);
  }
  return ['chips.simpler', 'chips.fiveMcqs', 'chips.makeTestOnThis'];
}
