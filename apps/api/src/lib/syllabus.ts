import type { TenantDb } from '@kiwiteach/db';
import { sql } from 'kysely';

/**
 * Syllabus exclusions, shared by every place that picks questions from the
 * bank (class tests, student practice). Use it inside a query that has the
 * bank's questions as `q`:
 *
 *   .where((eb) => eb.not(eb.exists(excludedFor(db, schoolId, classId))))
 *
 * School-wide exclusions always apply; a class's own apply when `classId` is given.
 */
export function excludedFor(db: TenantDb, schoolId: string, classId?: string | null) {
  return db.query
    .selectFrom('syllabus_exclusions as x')
    .select('x.id')
    .where('x.school_id', '=', schoolId)
    .where((eb) =>
      classId
        ? eb.or([eb('x.class_id', 'is', null), eb('x.class_id', '=', classId)])
        : eb('x.class_id', 'is', null),
    )
    .where(
      sql<boolean>`${sql.ref('x.chapter_id')} = ${sql.ref('q.chapter_id')} and (${sql.ref('x.topic')} is null or ${sql.ref('x.topic')} = ${sql.ref('q.topic_tag')})`,
    );
}
