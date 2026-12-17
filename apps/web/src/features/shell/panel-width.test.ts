import { describe, expect, it } from 'vitest';
import { chatShare, SIDEBAR, savedNumber, sidebarAt, sidebarStep } from './panel-width';

const open = { width: 248, collapsed: false };

describe('the left panel', () => {
  it('follows the pointer within its limits', () => {
    expect(sidebarAt(300.4, open)).toEqual({ width: 300, collapsed: false });
    expect(sidebarAt(170, open)).toEqual({ width: SIDEBAR.min, collapsed: false });
    expect(sidebarAt(900, open)).toEqual({ width: SIDEBAR.max, collapsed: false });
  });

  it('folds to icons on a narrow drag, keeps its width, and opens again', () => {
    const folded = sidebarAt(90, { width: 300, collapsed: false });
    expect(folded).toEqual({ width: 300, collapsed: true });
    expect(sidebarAt(260, folded)).toEqual({ width: 260, collapsed: false });
  });

  it('moves with the arrow keys', () => {
    expect(sidebarStep(16, open).width).toBe(264);
    expect(sidebarStep(-16, { width: 200, collapsed: false }).collapsed).toBe(true);
    expect(sidebarStep(16, { width: 300, collapsed: true })).toEqual({
      width: 200,
      collapsed: false,
    });
    expect(sidebarStep(-16, { width: 300, collapsed: true }).collapsed).toBe(true);
  });
});

describe('saved sizes', () => {
  it('ignores missing or broken values and keeps the rest in range', () => {
    expect(savedNumber(null, 200, 420, 248)).toBe(248);
    expect(savedNumber('', 200, 420, 248)).toBe(248);
    expect(savedNumber('wide', 200, 420, 248)).toBe(248);
    expect(savedNumber('320', 200, 420, 248)).toBe(320);
    expect(savedNumber('9999', 200, 420, 248)).toBe(420);
    expect(chatShare(5)).toBe(25);
    expect(chatShare(90)).toBe(75);
  });
});
