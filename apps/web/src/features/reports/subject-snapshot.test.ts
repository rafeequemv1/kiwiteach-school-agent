import { describe, expect, it } from 'vitest';
import { subjectSnapshots } from './subject-snapshot';

const attempt = (subjects: Record<string, [number, number, number]>, counted = true) => ({
  examId: 'e',
  examName: 'Test',
  submittedAt: 1,
  score: 0,
  maxScore: 1,
  correct: 0,
  wrong: 0,
  unattempted: 0,
  attemptNo: 1,
  counted,
  subjects: Object.fromEntries(
    Object.entries(subjects).map(([k, [correct, wrong, unattempted]]) => [
      k,
      { correct, wrong, unattempted },
    ]),
  ),
});

describe('subject snapshots', () => {
  it('totals counted attempts per subject, with trend, impression and points', () => {
    const rows = subjectSnapshots([
      attempt({ Physics: [2, 6, 2], Biology: [8, 1, 1] }),
      attempt({ Physics: [9, 9, 9] }, false),
      attempt({ Physics: [6, 2, 2], Biology: [9, 1, 0] }),
    ]);
    expect(rows.map((r) => r.subject)).toEqual(['Biology', 'Physics']);
    const [bio, phy] = rows;
    expect(bio).toMatchObject({ tests: 2, correct: 17, correctPct: 85, impression: 'strong' });
    expect(bio?.points).toContain('strongest');
    expect(phy).toMatchObject({ tests: 2, correct: 8, wrong: 8, trend: 'up' });
    expect(phy?.impression).toBe('practice');
    expect(phy?.points).toContain('weakest');
  });
});
