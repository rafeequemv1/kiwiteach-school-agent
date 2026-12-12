import type { ApprovalCard, MessageMeta, ToolStep } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { describeCard } from './approval-card';
import { suggestionsFor } from './suggestions';

const step = (name: ToolStep['name'], ok = true): ToolStep => ({
  id: name,
  name,
  ok,
  count: null,
  detail: null,
});
const meta = (...steps: ToolStep[]): MessageMeta => ({
  steps,
  approvals: [],
  charts: [],
  files: [],
});

describe('suggestion chips', () => {
  it('follow what the answer did', () => {
    expect(
      suggestionsFor(meta(step('list_chapters'), step('search_questions')), [], false),
    ).toEqual(['chips.makeTest20', 'chips.mixTest', 'chips.hardOnly']);
    expect(suggestionsFor(meta(step('class_summary')), [], false)[0]).toBe('chips.weakTopics');
    expect(suggestionsFor(meta(step('exam_calendar')), [], false)).toContain('chips.publishExam');
    expect(suggestionsFor(null, [], false)).toEqual([
      'chips.simpler',
      'chips.fiveMcqs',
      'chips.makeTestOnThis',
    ]);
  });

  it('offer next steps for what was made, and nothing while a card waits', () => {
    const test = { kind: 'class_test', testId: 't', name: 'T', questionCount: 5 } as const;
    expect(suggestionsFor(meta(step('list_chapters')), [test], false)[0]).toBe('chips.publishTest');
    expect(suggestionsFor(meta(step('list_chapters')), [], true)).toEqual([]);
    // A failed step does not count as having looked something up.
    expect(suggestionsFor(meta(step('list_classes', false)), [], false)[0]).toBe('chips.simpler');
  });

  it('are at most three', () => {
    const all = meta(step('class_summary'), step('list_chapters'), step('exam_calendar'));
    expect(suggestionsFor(all, [], false).length).toBeLessThanOrEqual(3);
  });
});

describe('approval card text', () => {
  const base: ApprovalCard = {
    token: 'x',
    key: 'k'.repeat(64),
    tool: 'create_class_test',
    name: 'Optics test',
    chapters: [
      { name: 'Ray Optics', count: 10 },
      { name: 'Wave Optics', count: 5 },
    ],
    mix: { easy: 30, medium: 50, hard: 20 },
    classes: [],
    opensAt: null,
    closesAt: null,
    durationMinutes: null,
    expiresAt: 0,
  };

  it('describes a class test with its chapters and mix', () => {
    expect(describeCard(base)).toBe(
      'Make the class test “Optics test” with 15 questions from Ray Optics (10), Wave Optics (5). Easy 30% · Medium 50% · Hard 20%',
    );
  });

  it('describes an exam with its classes, or anyone with the code', () => {
    const exam: ApprovalCard = {
      ...base,
      tool: 'publish_online_exam',
      chapters: [],
      mix: null,
      classes: ['9 B'],
      opensAt: 1_800_000_000,
      closesAt: 1_800_003_600,
      durationMinutes: 40,
    };
    expect(describeCard(exam)).toMatch(
      /^Publish “Optics test” as an online exam for 9 B, open .+ 40 minutes\.$/,
    );
    expect(describeCard({ ...exam, classes: [] })).toContain('anyone with the exam code');
  });
});
