import { fakeBlock } from './fake-blocks';
import type { ChatModel, Turn } from './model';
import type { ToolCall, ToolSpec } from './tool-calls';

/**
 * A stand-in model for tests and the smoke test (AI_FAKE=1, never in
 * production). Answers echo the question; tool calls follow a script, so the
 * agent loop is tested deterministically:
 *
 * - `[[tool:name {"arg":1}]]` in the question: call these tools in order, one
 *   per step, then answer. `$chapter`, `$test` or `$class` in the arguments
 *   is replaced by the first such id in the latest tool result.
 * - `[[loop:name]]`: call that tool at every step (tests the step cap).
 * - Otherwise "schedule … test" lists tests and proposes putting the first
 *   on the calendar on 2030-01-07; "class test" asks for chapters and then a
 *   one-question test from the first one; "plot class averages (for the
 *   last N tests)" reads class_averages then charts it; another "chart"
 *   charts the first class's results over time; "calendar" reads the calendar.
 * - A question with an attached file that asks for questions drafts three
 *   from the file, then proposes saving them as a class test.
 * - Drawn formats (slides, mind map, flash cards, lesson plan, descriptive
 *   paper) stream a fixed block after the echo (fake-blocks.ts).
 */

const estimate = (text: string) => Math.ceil(text.length / 4);
const usage = (turns: Turn[]) => ({
  inputTokens: estimate(turns.map((t) => t.content).join('')),
  outputTokens: 30,
});

function reply(turns: Turn[]): string {
  const question = [...turns].reverse().find((t) => t.role === 'user')?.content ?? '';
  const system = turns.find((t) => t.role === 'system')?.content ?? '';
  const grounded = system.includes('[C1]');
  const skill = /\nSkill: (.+)\n/.exec(system)?.[1];
  const notes = (/<memory>\n([\s\S]*?)\n<\/memory>/.exec(system)?.[1] ?? '').split('\n');
  const summary = system.includes('<thread_summary>');
  return `**Answer.** You asked: ${question.slice(0, 80)}. The area is $\\pi r^2$.${
    grounded ? ' This is in the chapter [C1].' : ''
  }${skill ? ` Using the skill ${skill}.` : ''}${
    notes[0] ? ` I remember ${notes.length} note${notes.length === 1 ? '' : 's'}.` : ''
  }${summary ? ' I have the earlier summary.' : ''}`;
}

type Script = { name: string; args: string }[];

function scriptFor(question: string, system = ''): { script: Script; loop: boolean } {
  const loop = /\[\[loop:(\w+)\]\]/.exec(question);
  if (loop?.[1]) return { script: [{ name: loop[1], args: '{}' }], loop: true };
  const script: Script = [];
  for (const m of question.matchAll(/\[\[tool:(\w+)\s*(\{.*?\})?\]\]/g)) {
    script.push({ name: m[1] ?? '', args: m[2] ?? '{}' });
  }
  if (script.length > 0) return { script, loop: false };
  // A question with an attached file asking for questions: draft them, then propose saving.
  const file = /<file id="([0-9a-f-]{36})"/.exec(question)?.[1];
  if (
    file &&
    /\b(mcqs?|questions?|quiz)\b/i.test(question.split('The teacher attached')[0] ?? '')
  ) {
    return {
      script: [
        { name: 'draft_questions_from_file', args: `{"fileId":"${file}","count":3}` },
        { name: 'save_questions_as_test', args: '{"draftId":"$draft"}' },
      ],
      loop: false,
    };
  }
  if (/\bschedule\b.*\btest\b/i.test(question)) {
    return {
      script: [
        { name: 'list_class_tests', args: '{}' },
        { name: 'schedule_class_test', args: '{"testId":"$test","date":"2030-01-07"}' },
      ],
      loop: false,
    };
  }
  if (/\b(chart|graph|plot)\b/i.test(question) && /class averages/i.test(question)) {
    const last = /last (\d+)/i.exec(question)?.[1];
    return {
      script: [
        { name: 'class_averages', args: last ? `{"lastTests":${last}}` : '{}' },
        { name: 'make_chart', args: '{"dataset":"$dataset"}' },
      ],
      loop: false,
    };
  }
  if (/\b(chart|graph|plot)\b/i.test(question)) {
    return {
      script: [
        { name: 'list_classes', args: '{}' },
        { name: 'exam_results_over_time', args: '{"classId":"$class"}' },
        { name: 'make_chart', args: '{"dataset":"$dataset"}' },
      ],
      loop: false,
    };
  }
  if (/class test/i.test(question)) {
    return {
      script: [
        { name: 'list_chapters', args: '{}' },
        {
          name: 'create_class_test',
          args: '{"name":"Agent test","chapters":[{"chapterId":"$chapter","count":1}]}',
        },
      ],
      loop: false,
    };
  }
  if (/calendar/i.test(question) || system.includes('Format: calendar.')) {
    return { script: [{ name: 'exam_calendar', args: '{}' }], loop: false };
  }
  return { script: [], loop: false };
}

/** Fills $chapter, $test and $class from the ids in the latest tool result. */
function fill(args: string, latest: string): Record<string, unknown> {
  const ids = (key: string) =>
    new RegExp(`"${key}":"([0-9a-f-]{36})"`).exec(latest)?.[1] ??
    /"id":"([0-9a-f-]{36})"/.exec(latest)?.[1] ??
    '';
  const text = args
    .replace(/\$chapter/g, ids('chapterId'))
    .replace(/\$test/g, ids('testId'))
    .replace(/\$class/g, ids('classId'))
    .replace(/\$dataset/g, /"dataset":"(d\d+)"/.exec(latest)?.[1] ?? '')
    .replace(/\$draft/g, /"draftId":"([0-9a-f-]{36})"/.exec(latest)?.[1] ?? '');
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export const fakeModel: ChatModel = {
  id: 'fake',
  async step(turns, tools: ToolSpec[]) {
    const system = turns[0]?.content ?? '';
    if (system.startsWith('Summarise')) {
      const count = turns.filter((t) => t.role !== 'system').length;
      return { text: `Earlier: ${count} messages about the class.`, toolCalls: [], usage: null };
    }
    const lastUser = turns.findLastIndex((t) => t.role === 'user');
    const after = turns.slice(lastUser + 1);
    const done = after.filter((t) => t.role === 'assistant').length;
    const results = after.filter((t) => t.role === 'tool');
    const { script, loop } = scriptFor(turns[lastUser]?.content ?? '', system);
    const next = loop ? script[0] : script[done];
    if (next && tools.some((t) => t.name === next.name)) {
      const call: ToolCall = {
        id: `fake_${done + 1}`,
        name: next.name,
        arguments: fill(next.args, results.at(-1)?.content ?? ''),
      };
      return { text: '', toolCalls: [call], usage: usage(turns) };
    }
    const used = results.map((t) => /name="(\w+)"/.exec(t.content)?.[1]).filter(Boolean);
    const waiting = results.some((t) => t.content.includes('awaiting_approval'));
    const text = used.length
      ? `**Done.** I used ${used.join(', ')}.${waiting ? ' Please approve the card to go ahead.' : ''}`
      : reply(turns);
    return { text, toolCalls: [], usage: usage(turns) };
  },
  async *stream(turns) {
    const system = turns.find((t) => t.role === 'system')?.content ?? '';
    const all = reply(turns) + fakeBlock(system);
    for (let i = 0; i < all.length; i += 12) {
      yield all.slice(i, i + 12);
      await new Promise((r) => setTimeout(r, 5));
    }
    return usage(turns);
  },
};
