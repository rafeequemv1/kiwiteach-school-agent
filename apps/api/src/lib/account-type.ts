import type { TenantDb } from '@kiwiteach/db';
import type { AccountType } from '@kiwiteach/shared';
import { ApiError } from '../errors';

/**
 * Makes the account a student's or a teacher's. A student of a school cannot
 * become a teacher (staff codes and teacher tools are for teacher accounts).
 */
export async function saveAccountType(
  db: TenantDb,
  userId: string,
  accountType: AccountType,
): Promise<void> {
  if (accountType === 'teacher') {
    const student = await db.query
      .selectFrom('memberships')
      .select('school_id')
      .where('user_id', '=', userId)
      .where('role', '=', 'student')
      .executeTakeFirst();
    if (student) {
      throw new ApiError(
        409,
        'student_member',
        'You are a student of a school, so this account cannot become a teacher account.',
      );
    }
  }
  await db.query
    .updateTable('users')
    .set({ account_type: accountType, updated_at: Math.floor(Date.now() / 1000) })
    .where('id', '=', userId)
    .execute();
}
