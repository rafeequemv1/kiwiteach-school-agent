export const ROLES = ['owner', 'admin', 'teacher', 'student'] as const;
export type Role = (typeof ROLES)[number];

const PERMISSIONS = {
  'school.read': ['owner', 'admin', 'teacher', 'student'],
  'school.manage': ['owner'],
  'members.read': ['owner', 'admin', 'teacher'],
  'members.manage': ['owner', 'admin'],
  'audit.read': ['owner', 'admin'],
  'ai.use': ['owner', 'admin', 'teacher'],
  'questions.read': ['owner', 'admin', 'teacher'],
  'tests.write': ['owner', 'admin', 'teacher'],
  'students.manage': ['owner', 'admin', 'teacher'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Deny by default: a missing or unknown role never has any permission. */
export function can(role: unknown, permission: Permission): boolean {
  if (!isRole(role)) return false;
  const allowed: readonly Role[] = PERMISSIONS[permission];
  return allowed.includes(role);
}
