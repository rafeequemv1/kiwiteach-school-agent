import { env } from 'cloudflare:workers';

export interface Seed {
  schoolA: string;
  schoolB: string;
  users: Record<
    'aOwner' | 'aTeacher' | 'aStudent' | 'bOwner' | 'bTeacher' | 'bStudent' | 'both' | 'outsider',
    string
  >;
  members: { a: string[]; b: string[] };
}

/** Two schools with staff and students, written directly (no guard), like a migration would. */
export async function seedSchools(db: D1Database = env.DB): Promise<Seed> {
  const id = () => crypto.randomUUID();
  const users = {
    aOwner: id(),
    aTeacher: id(),
    aStudent: id(),
    bOwner: id(),
    bTeacher: id(),
    bStudent: id(),
    both: id(),
    outsider: id(),
  };
  const schoolA = id();
  const schoolB = id();
  const membership = [
    [schoolA, users.aOwner, 'owner'],
    [schoolA, users.aTeacher, 'teacher'],
    [schoolA, users.aStudent, 'student'],
    [schoolA, users.both, 'teacher'],
    [schoolB, users.bOwner, 'owner'],
    [schoolB, users.bTeacher, 'teacher'],
    [schoolB, users.bStudent, 'student'],
    [schoolB, users.both, 'student'],
  ] as const;
  await db.batch([
    ...Object.entries(users).map(([name, userId]) =>
      db
        .prepare('insert into users (id, email, display_name) values (?, ?, ?)')
        .bind(userId, `${name.toLowerCase()}-${userId.slice(0, 8)}@example.test`, name),
    ),
    db
      .prepare('insert into schools (id, name, slug, created_by) values (?, ?, ?, ?), (?, ?, ?, ?)')
      .bind(
        schoolA,
        'Alpha School',
        `alpha-${schoolA.slice(0, 8)}`,
        users.aOwner,
        schoolB,
        'Beta School',
        `beta-${schoolB.slice(0, 8)}`,
        users.bOwner,
      ),
    ...membership.map(([school, user, role]) =>
      db
        .prepare('insert into memberships (school_id, user_id, role) values (?, ?, ?)')
        .bind(school, user, role),
    ),
    db.prepare('insert into ai_budgets (school_id) values (?), (?)').bind(schoolA, schoolB),
  ]);
  return {
    schoolA,
    schoolB,
    users,
    members: {
      a: membership.filter(([s]) => s === schoolA).map(([, u]) => u),
      b: membership.filter(([s]) => s === schoolB).map(([, u]) => u),
    },
  };
}

/**
 * Brings back the old pyq_questions_neet table (migration 0002's definition),
 * which 0095 dropped, for tests that run older migrations again over fake rows.
 */
export async function createLegacyPyqTable(db: D1Database = env.DB): Promise<void> {
  const create = env.MIGRATIONS.find((m) => m.name.startsWith('0002_'))?.queries.find((q) =>
    q.includes('CREATE TABLE "pyq_questions_neet"'),
  );
  if (!create) throw new Error('migration 0002 has no pyq_questions_neet table');
  await db.prepare(create.replace('CREATE TABLE', 'CREATE TABLE IF NOT EXISTS')).run();
}

/**
 * Brings back the old question_bank_neet table (its last shape, from
 * migrations 0002 and 0030), which 0097 dropped, for tests that run older
 * migrations again over fake rows. Nothing references it any more.
 */
export async function createLegacyBankTable(db: D1Database = env.DB): Promise<void> {
  await db
    .prepare(
      `create table if not exists question_bank_neet (
        id text primary key, chapter_id text, question_text text not null, options text,
        correct_index integer, difficulty text, question_type text, explanation text,
        figure_url text, column_a text, column_b text, correct_matches text, page_number integer,
        created_at text not null, chapter_name text, subject_name text, class_name text,
        user_id text, source_figure_url text, topic_tag text, prompt_set_id text,
        prompt_generation_source text, generation_model text, prompt_set_name text,
        source_figure_index integer, source text not null, option_image_urls text not null,
        visual_type text not null, sample_key real not null, student_batch text not null,
        figure_high_density integer not null, concept_index integer not null,
        time_to_solve integer, source_passages text, quality_rating integer,
        stem_image_urls text not null, figure_layout text not null, tags text not null,
        retired_at integer, retired_by text, retire_reason text, duplicate_of text, stem_hash text
      ) strict`,
    )
    .run();
}
