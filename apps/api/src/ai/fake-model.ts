import { FAKE_MCQ_MARKDOWN, fakeBlock } from './fake-blocks';
import type { ChatModel, Turn } from './model';
import { textStep } from './step-stream';
import type { ToolCall, ToolSpec } from './tool-calls';

/**
 * A stand-in model for tests and the smoke test (AI_FAKE=1, never in
 * production). Answers echo the question; tool calls follow a script, so the
 * agent loop is tested deterministically:
 *
 * - `[[tool:name {"arg":1}]]` in the question: call these tools in order, one
 *   per step, then answer. `$chapter`, `$test` or `$class` in the arguments
 *   is replaced by the first such id in the latest tool result.
 * - `[[loop:name {"arg":1}]]`: call that tool at every step (tests the step cap and
 *   that a failed call is not repeated).
 * - The final answer names the tools used, the error codes they returned and,
 *   when list_chapters found nothing, the classes it offered.
 * - Otherwise "schedule … test" lists tests and proposes putting the first
 *   on the calendar on 2030-01-07; "class test" asks for chapters and then a
 *   one-question test from the first one; "plot class averages (for the
 *   last N tests)" reads class_averages then charts it; another "chart"
 *   charts the first class's results over time; "calendar" reads the calendar.
 * - `[[written:name]]`: the first step writes the call as text inside prose,
 *   as Llama models sometimes do (the streamed text must be taken back).
 * - `[[slow]]`: every step waits 0.7 s first (the smoke test watches the live steps).
 * - Steps stream (streamStep) a few characters at a time, so the live steps
 *   and the streamed answer can be seen in the smoke test.
 * - "make it N questions", "rename it to X", "schedule it for …" act on the
 *   test named in the prompt's <recent_test> (follow-ups to a made test).
 * - A question with an attached file that asks for questions drafts three
 *   from the file, then proposes saving them as a class test.
 * - "sample mcq …": an MCQ paper in free Markdown, cut off (fake-blocks.ts).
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
  const mcp = /<tool_result name="mcp:[^"]*">\n(.*)\n<\/tool_result>/.exec(system)?.[1];
  const said = mcp ? (JSON.parse(mcp) as { text?: string }).text : undefined;
  if (/\bsample mcq\b/i.test(question)) return FAKE_MCQ_MARKDOWN;
  return `**Answer.** You asked: ${question.slice(0, 80)}. The area is $\\pi r^2$.${
    grounded ? ' This is in the chapter [C1].' : ''
  }${skill ? ` Using the skill ${skill}.` : ''}${
    notes[0] ? ` I remember ${notes.length} note${notes.length === 1 ? '' : 's'}.` : ''
  }${summary ? ' I have the earlier summary.' : ''}${said ? ` The connected tool said: ${said}` : ''}`;
}

type Script = { name: string; args: string }[];

function scriptFor(question: string, system = ''): { script: Script; loop: boolean } {
  const loop = /\[\[loop:(\w+)\s*(\{.*?\})?\]\]/.exec(question);
  if (loop?.[1]) return { script: [{ name: loop[1], args: loop[2] ?? '{}' }], loop: true };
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
  const followUp = followUpScript(question, system);
  if (followUp) return { script: followUp, loop: false };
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

/** "Make it 20 questions", "add 5 hard ones", "rename it to X", "schedule it for Friday". */
function followUpScript(question: string, system: string): Script | null {
  const json = /<recent_test>\n(.*)\n<\/recent_test>/.exec(system)?.[1];
  if (!json) return null;
  const test = JSON.parse(json) as {
    testId: string;
    questions: number;
    chapters: { chapterId: string }[];
  };
  const edit = (args: Record<string, unknown>) => [
    { name: 'edit_class_test', args: JSON.stringify({ testId: test.testId, ...args }) },
  ];
  const chapterId = test.chapters[0]?.chapterId ?? '';
  const total = /\bmake it (\d+)/i.exec(question)?.[1];
  if (total) return edit({ add: [{ chapterId, count: Number(total) - test.questions }] });
  const more = /\badd (\d+)/i.exec(question)?.[1];
  if (more) return edit({ add: [{ chapterId, count: Number(more) }] });
  const name = /\b(?:rename it|change the name|call it)\b(?: to)? (.+)$/i.exec(question)?.[1];
  if (name) return edit({ name: name.trim() });
  if (/\bschedule it\b/i.test(question)) {
    return [
      {
        name: 'schedule_class_test',
        args: JSON.stringify({ testId: test.testId, date: '2030-01-11' }),
      },
    ];
  }
  return null;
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

const pause = () => new Promise((r) => setTimeout(r, 5));

async function* pieces(text: string, size = 8) {
  for (let i = 0; i < text.length; i += size) {
    yield text.slice(i, i + size);
    await pause();
  }
}

export const fakeModel: ChatModel = {
  id: 'fake',
  async *streamStep(turns, tools: ToolSpec[], maxTokens) {
    const lastUser = turns.findLastIndex((t) => t.role === 'user');
    const written = /\[\[written:(\w+)\]\]/.exec(turns[lastUser]?.content ?? '')?.[1];
    if (written && turns.length - 1 === lastUser && tools.some((t) => t.name === written)) {
      return yield* textStep(pieces(`Let me look that up for you. [${written}()]`), tools);
    }
    // `[[slow]]`: each step takes a moment, so the live steps can be seen.
    if (turns[lastUser]?.content.includes('[[slow]]')) {
      await new Promise((r) => setTimeout(r, 700));
    }
    const step = await fakeModel.step(turns, tools, maxTokens);
    if (step.toolCalls.length > 0) return step;
    yield* pieces(step.text);
    return step;
  },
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
    const errors = results.flatMap((t) => /"error":"(\w+)"/.exec(t.content)?.[1] ?? []);
    const offered = results.map((t) => /"classes":\[([^\]]*)\]/.exec(t.content)?.[1]).find(Boolean);
    const text = used.length
      ? `**Done.** I used ${used.join(', ')}.${waiting ? ' Please approve the card to go ahead.' : ''}${
          errors.length ? ` Errors: ${errors.join(', ')}.` : ''
        }${offered ? ` Classes: ${offered.replace(/"/g, '')}.` : ''}`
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
