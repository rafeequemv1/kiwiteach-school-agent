import { describe, expect, it } from 'vitest';
import { initialsFor } from './account-menu';
import { pathForSection, sectionFromPath } from './route';
import { canOpen, homeSection, SECTIONS, workspaceNav } from './sections';

describe('app addresses', () => {
  it('reads the section from /app/<section>/...', () => {
    expect(sectionFromPath('/app/paper-tests')).toBe('paper-tests');
    expect(sectionFromPath('/app/paper-tests/abc')).toBe('paper-tests');
    expect(sectionFromPath('/app')).toBeNull();
    expect(sectionFromPath('/app/')).toBeNull();
    expect(sectionFromPath('/app/nope')).toBeNull();
    expect(sectionFromPath('/apple/overview')).toBeNull();
    expect(sectionFromPath('/app/constructor')).toBeNull();
  });

  it('round-trips every section', () => {
    for (const id of Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]) {
      expect(sectionFromPath(pathForSection(id))).toBe(id);
    }
  });
});

describe('who sees what', () => {
  it('keeps the old sidebar order and homes', () => {
    expect(workspaceNav('teacher')).toEqual([
      'overview',
      'paper-tests',
      'online-exams',
      'students',
      'reports',
      'skills',
    ]);
    expect(workspaceNav('student')).toEqual(['online-tests', 'mock-tests']);
    expect(homeSection('teacher')).toBe('ai-chat');
    expect(homeSection('student')).toBe('online-tests');
  });

  it('keeps students out of teacher sections and admin to school admins', () => {
    expect(canOpen('students', 'student', false)).toBe(false);
    expect(canOpen('mock-tests', 'student', false)).toBe(true);
    expect(canOpen('settings', 'student', false)).toBe(true);
    expect(canOpen('mock-tests', 'teacher', false)).toBe(false);
    expect(canOpen('admin', 'teacher', false)).toBe(false);
    expect(canOpen('admin', 'teacher', true)).toBe(true);
  });
});

describe('account initials', () => {
  const user = { id: '00000000-0000-4000-8000-000000000000', accountType: null };
  it('uses the name, else the email', () => {
    expect(initialsFor({ ...user, email: 'a@b.c', displayName: 'Asha Rao' })).toBe('AR');
    expect(initialsFor({ ...user, email: 'ravi.kumar@b.c', displayName: null })).toBe('RK');
    expect(initialsFor({ ...user, email: 'x@b.c', displayName: '  ' })).toBe('X');
  });
});
