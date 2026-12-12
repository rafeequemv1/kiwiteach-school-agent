-- Which bank questions each school has used (class tests, online exams,
-- printed paper sets), so question picking can prefer fresh questions and
-- avoid ones used recently, and the question bank can say "used 3 times".
-- One row per question per use; only the school's own routes read it.
create table question_usage (
  school_id text not null references schools (id) on delete cascade,
  question_id text not null references question_bank_neet (id) on delete cascade,
  kind text not null check (kind in ('class_test', 'online_exam', 'paper')),
  source_id text not null check (length(source_id) between 1 and 64),
  used_at integer not null default (unixepoch()),
  primary key (school_id, question_id, kind, source_id)
) strict, without rowid;
create index question_usage_recent on question_usage (school_id, used_at);

-- What schools used before this table existed.
insert or ignore into question_usage (school_id, question_id, kind, source_id, used_at)
  select t.school_id, q.question_id, 'class_test', t.id, t.created_at
  from class_tests t
  join class_test_questions q on q.test_id = t.id and q.school_id = t.school_id;
insert or ignore into question_usage (school_id, question_id, kind, source_id, used_at)
  select e.school_id, q.question_id, 'online_exam', e.id, e.created_at
  from online_exams e
  join class_test_questions q on q.test_id = e.test_id and q.school_id = e.school_id;
