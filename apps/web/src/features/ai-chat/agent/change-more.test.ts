import type { ApprovalCard } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { describeCard } from './approval-card';
import { madeMore } from './change-more';
import { stepReason } from './tool-trace';

/** Card and result lines for the folder, copy, status, order and memory tools, and failed steps. */

const card = (tool: ApprovalCard['tool'], more: Partial<ApprovalCard> = {}): ApprovalCard => ({
  token: 't',
  key: 'k'.repeat(64),
  tool,
  name: 'Optics test',
  chapters: [],
  mix: null,
  classes: [],
  opensAt: null,
  closesAt: null,
  durationMinutes: null,
  expiresAt: 0,
  ...more,
});

describe('more agent cards', () => {
  it('describes each new change in plain words', () => {
    expect(describeCard(card('create_test_folder', { name: 'Heat' }))).toBe(
      'Create the class test folder “Heat”.',
    );
    expect(
      describeCard(card('move_tests_to_folder', { change: { folder: null, tests: ['A', 'B'] } })),
    ).toBe('Move A, B to the top of Class tests.');
    expect(describeCard(card('set_test_status', { change: { status: 'ready' } }))).toBe(
      'Set the status of “Optics test” to Ready.',
    );
    expect(describeCard(card('assign_test_classes'))).toBe('Take every class off “Optics test”.');
    expect(describeCard(card('reorder_test_questions', { change: { order: [2, 1] } }))).toContain(
      '2, 1',
    );
    expect(describeCard(card('remember_note', { change: { note: 'Likes hard MCQs' } }))).toContain(
      '“Likes hard MCQs”',
    );
  });

  it('says what an approved change did', () => {
    const made = { kind: 'change' as const, name: 'x', count: 3, day: null, at: null, id: null };
    expect(madeMore({ ...made, tool: 'move_tests_to_folder' })).toBe('3 tests moved');
    expect(madeMore({ ...made, tool: 'edit_class_test' })).toBeNull();
  });

  it('gives a failed step a short reason', () => {
    expect(stepReason('chapter_not_found')).toBe('Chapter not in your question bank');
    expect(stepReason('no_question_bank')).toBe('Your school has no question bank yet');
    expect(stepReason('test_changed')).toBe('The test changed since; ask again.');
    expect(stepReason(null)).toBe('Could not finish this step');
  });
});
