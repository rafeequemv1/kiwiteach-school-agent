import * as z from 'zod';

/** KiwiTeach's own staff, outside any school. Reviewing ended; its role and rows are kept. */
export const PLATFORM_ROLES = ['reviewer', 'operator'] as const;
export const PlatformRoleSchema = z.enum(PLATFORM_ROLES);
export type PlatformRole = z.infer<typeof PlatformRoleSchema>;
