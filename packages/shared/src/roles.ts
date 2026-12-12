export const ROLES = ['owner', 'admin', 'teacher', 'student'] as const;
export type Role = (typeof ROLES)[number];

const PERMISSIONS = {
  'school.read': ['owner', 'admin', 'teacher', 'student'],
  'school.manage': ['owner'],
  'members.read': ['owner', 'admin', 'teacher'],
  'members.manage': ['owner', 'admin'],
  'audit.read': ['owner', 'admin'],
  'billing.manage': ['owner', 'admin'],
  'ai.use': ['owner', 'admin', 'teacher'],
  'questions.read': ['owner', 'admin', 'teacher'],
  'tests.write': ['owner', 'admin', 'teacher'],
  'students.manage': ['owner', 'admin', 'teacher'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;
/** Every permission, in the order Admin > Roles & permissions lists them. */
export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as Permission[];

export function isPermission(value: unknown): value is Permission {
  return typeof value === 'string' && Object.hasOwn(PERMISSIONS, value);
}

/** Each permission and the school roles that hold it (Admin's read-only matrix). */
export const PERMISSION_MATRIX: Readonly<Record<Permission, readonly Role[]>> = PERMISSIONS;

/** True when `a` is a higher role than `b`; ROLES runs from highest to lowest. */
export function outranks(a: Role, b: Role): boolean {
  return ROLES.indexOf(a) < ROLES.indexOf(b);
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Deny by default: a missing or unknown role never has any permission. */
export function can(role: unknown, permission: Permission): boolean {
  if (!isRole(role)) return false;
  const allowed: readonly Role[] = PERMISSIONS[permission];
  return allowed.includes(role);
}

/**
 * What a member may do in a school: their built-in role's permissions plus
 * any a custom role grants (Admin > Roles & permissions). The API's tenant
 * check, the AI chat's tools and the app's sidebar all use this one rule.
 */
export function effectivePermissions(
  role: unknown,
  granted: Iterable<Permission> = [],
): Permission[] {
  const extra = new Set(granted);
  return PERMISSION_KEYS.filter((p) => can(role, p) || extra.has(p));
}
