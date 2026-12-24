import { effectivePermissions } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { initialsFor } from './account-menu';
import { pathForSection, sectionFromPath } from './route';
import { canOpen, homeSection, permissionsIn, SECTIONS, workspaceNav } from './sections';
import { asStudent } from './student-view';

const STUDENT = ['home', 'mock-tests', 'past-papers', 'chapter-tests', 'results', 'online-tests'];

it('shows an operator the plain student app in student view', () => {
  const me = {
    user: { accountType: 'teacher', email: 'a@b.c' },
    schools: [{ id: 's' }],
    platformRoles: ['operator'],
  } as unknown as Parameters<typeof asStudent>[0];
  expect(asStudent(me)).toMatchObject({
    user: { accountType: 'student', email: 'a@b.c' },
    schools: [],
    platformRoles: [],
  });
});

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
    expect(workspaceNav('student')).toEqual(STUDENT);
    expect(homeSection('teacher')).toBe('ai-chat');
    expect(homeSection('student')).toBe('home');
  });

  it('keeps students out of teacher sections and admin to operators', () => {
    expect(canOpen('students', 'student', false)).toBe(false);
    expect(canOpen('mock-tests', 'student', false)).toBe(true);
    expect(canOpen('settings', 'student', false)).toBe(true);
    expect(canOpen('mock-tests', 'teacher', false)).toBe(false);
    expect(canOpen('home', 'teacher', false)).toBe(false);
    expect(canOpen('admin', 'teacher', false)).toBe(false);
    expect(canOpen('admin', 'teacher', true)).toBe(true);
  });
});

describe('custom role grants', () => {
  it('shows a student the sections their extra grants open', () => {
    const perms = permissionsIn([
      { permissions: effectivePermissions('student', ['tests.write', 'ai.use']) },
    ]);
    expect(workspaceNav('student', perms)).toEqual([
      ...STUDENT,
      'paper-tests',
      'online-exams',
      'skills',
    ]);
    expect(canOpen('paper-tests', 'student', false, perms)).toBe(true);
    expect(canOpen('ai-chat', 'student', false, perms)).toBe(true);
    expect(canOpen('students', 'student', false, perms)).toBe(false);
  });

  it('keeps a plain student and a plain teacher where they were', () => {
    const student = permissionsIn([{ permissions: effectivePermissions('student') }]);
    expect(workspaceNav('student', student)).toEqual(STUDENT);
    const teacher = permissionsIn([{ permissions: effectivePermissions('teacher') }]);
    expect(workspaceNav('teacher', teacher)).toEqual(workspaceNav('teacher'));
    // No school yet: the account type alone decides.
    expect(permissionsIn([])).toBeNull();
    expect(canOpen('students', 'teacher', false, null)).toBe(true);
  });

  it('hides a staff section no school allows', () => {
    const perms = new Set(effectivePermissions('student', ['ai.use']));
    expect(workspaceNav('teacher', perms)).toEqual(['overview', 'skills']);
    expect(canOpen('students', 'teacher', false, perms)).toBe(false);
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
