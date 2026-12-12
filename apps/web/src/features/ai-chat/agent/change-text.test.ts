import type { ApprovalCard } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { describeCard } from './approval-card';

/** The approval card lines for editing tests, exams, classes and reports. */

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

describe('change cards', () => {
  it('describes an edit with each change', () => {
    expect(
      describeCard(
        card('edit_class_test', {
          chapters: [{ name: 'Wave Optics', count: 2 }],
          change: { rename: 'Unit Test 1', remove: [1, 3], replace: [2] },
        }),
      ),
    ).toBe(
      'Change the class test “Optics test”: rename it to “Unit Test 1”; remove question 1, 3; replace question 2; add Wave Optics (2).',
    );
  });

  it('describes deleting, cancelling and moving', () => {
    expect(describeCard(card('delete_class_test'))).toBe(
      'Delete the class test “Optics test”. This cannot be undone.',
    );
    expect(
      describeCard(card('unschedule_class_test', { change: { fromDay: '2030-01-07' } })),
    ).toMatch(/^Take “Optics test” off the calendar \(it was on .+2030\)\. The test is kept\.$/);
    expect(
      describeCard(
        card('schedule_class_test', {
          scheduledOn: '2030-01-11',
          change: { fromDay: '2030-01-07' },
        }),
      ),
    ).toMatch(/^Move “Optics test” from .+ to .+\.$/);
    expect(describeCard(card('cancel_online_exam', { change: { started: 3 } }))).toContain(
      '3 students already took it',
    );
    expect(describeCard(card('set_exam_results', { change: { results: 'on_submit' } }))).toBe(
      'Show students their scores in “Optics test” as soon as they submit.',
    );
  });

  it('describes classes, students and reports', () => {
    expect(describeCard(card('create_class', { name: '7B' }))).toBe(
      'Create the class “7B” with its own join code.',
    );
    expect(
      describeCard(
        card('add_students', { name: '9A', change: { added: ['Ravi (21)'], moved: ['Priya'] } }),
      ),
    ).toBe('Add to 9A: new students Ravi (21); move Priya from the roster.');
    expect(
      describeCard(
        card('report_question', { change: { reason: 'incorrect_figure', question: 'A lens…' } }),
      ),
    ).toBe('Report the question “A lens…” as having a wrong figure.');
  });
});
