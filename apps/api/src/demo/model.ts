import type { ChatModel } from '../ai/model';
import {
  classAverages,
  DEMO_CLASSES,
  DEMO_EXAMS,
  DEMO_SCHOOL_NAME,
  studentsByAverage,
} from './fixtures';

/**
 * The assistant in a demo: canned answers about the sample school, as in
 * the old app's demo (demoSchoolAgent.ts), so demos never spend the AI
 * budget. It reads only the fixtures, never the database.
 */

const SIGN_UP =
  '\n\n_This is the demo assistant: it answers from the sample school only. Create a free account to ask anything, make tests from your syllabus and more._';

const percent = (n: number) => `${n}%`;

function performance(): string {
  const weakest = studentsByAverage().slice(0, 4);
  const rows = weakest.map((s) => `| ${s.name} | ${s.className} | ${percent(s.percent)} |`);
  return [
    `**Students who need help** at ${DEMO_SCHOOL_NAME}, by their average across the last two weekly tests:`,
    '',
    '| Student | Class | Average |',
    '| --- | --- | --- |',
    ...rows,
    '',
    'Suggestion: a short revision test on their weakest subject this week, then compare.',
  ].join('\n');
}

function classes(): string {
  const rows = classAverages().map((r) => `| ${r.className} | ${r.exam} | ${percent(r.percent)} |`);
  return [
    '**Class averages** in the weekly tests:',
    '',
    '| Class | Test | Average |',
    '| --- | --- | --- |',
    ...rows,
  ].join('\n');
}

function roster(): string {
  return [
    `**${DEMO_SCHOOL_NAME}** has ${DEMO_CLASSES.length} classes:`,
    '',
    ...DEMO_CLASSES.map((k) => `- **${k.name}**: ${k.students.length} students`),
    '',
    'Open **Students** in the menu to see each class and add your own.',
  ].join('\n');
}

function tests(): string {
  return [
    '**Recent online tests:**',
    '',
    ...DEMO_EXAMS.map((e) => `- ${e.name} (${e.questionCount} questions, ${e.daysAgo} days ago)`),
    '',
    'Open **Reports** to see every student’s marks and subject breakdown.',
  ].join('\n');
}

function help(): string {
  return [
    'In the demo I can answer questions about the sample school. Try:',
    '',
    '- “Which students need help?”',
    '- “Compare the class averages”',
    '- “Show the recent tests”',
    '- “Which classes do we have?”',
  ].join('\n');
}

export function demoAnswer(question: string): string {
  const q = question.toLowerCase();
  if (/\b(weak|struggl|help|lowest|attention|improv|topper|rank)/.test(q)) return performance();
  if (/\b(average|compare|class(es)? (do|perform)|performance|accuracy)/.test(q)) return classes();
  if (/\b(tests?|exams?|results?|marks|scores?)\b/.test(q)) return tests();
  if (/\b(class(es)?|students?|roster|batch)\b/.test(q)) return roster();
  return help();
}

export const demoModel: ChatModel = {
  id: 'demo',
  async *stream(turns) {
    const reply = demoAnswer(turns.at(-1)?.content ?? '') + SIGN_UP;
    for (let i = 0; i < reply.length; i += 24) {
      yield reply.slice(i, i + 24);
      await new Promise((r) => setTimeout(r, 10));
    }
    return { inputTokens: 0, outputTokens: 0 };
  },
  // No tools in the demo: every step is the canned answer.
  async step(turns) {
    const text = demoAnswer(turns.at(-1)?.content ?? '') + SIGN_UP;
    return { text, toolCalls: [], usage: { inputTokens: 0, outputTokens: 0 } };
  },
};
