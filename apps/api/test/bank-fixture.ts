import { env } from 'cloudflare:workers';

/**
 * Test fixture only (never a migration): `test_bank_questions`, a view over
 * the question store's `questions` table (decision 0028) in the shape the
 * old question bank had, so tests can seed bank questions with the columns
 * they always used (question_text, options as strings, correct_index,
 * figure_url, topic_tag, ISO created_at, ...). Inserting into it writes a
 * `questions` row the way an operator's import would: exam from the
 * chapter's collection (NEET otherwise), subject from the chapter, status
 * verified (retired when retired_at is set), batch and stem hash in meta.
 * The API under test only ever reads and writes `questions`.
 */

const NEET = 'defae934-b7c9-4f25-9c11-e97047736b3f';

const VIEW = `create view if not exists test_bank_questions as select
  q.id as id, q.chapter_id as chapter_id, q.stem as question_text,
  (select json_group_array(json_extract(o.value, '$.text')) from json_each(q.options) o) as options,
  json_extract(q.answer, '$.index') as correct_index,
  case q.difficulty when 'easy' then 'Easy' when 'medium' then 'Medium' when 'hard' then 'Hard' end as difficulty,
  q.question_type as question_type, q.explanation as explanation,
  (select case when i.value like 'http%' or i.value like '/%' then i.value else '/files/' || i.value end
    from json_each(q.images) i where i.key = 0) as figure_url,
  json_extract(q.match_columns, '$.a') as column_a, json_extract(q.match_columns, '$.b') as column_b,
  json_extract(q.answer, '$.matches') as correct_matches, null as page_number,
  q.created_at as created_at, json_extract(q.meta, '$.chapter_name') as chapter_name, q.subject as subject_name,
  q.class_level as class_name, q.created_by as user_id,
  json_extract(q.meta, '$.source_figure_url') as source_figure_url, q.topic as topic_tag,
  json_extract(q.meta, '$.prompt_set_id') as prompt_set_id,
  json_extract(q.meta, '$.prompt_generation_source') as prompt_generation_source,
  json_extract(q.meta, '$.generation_model') as generation_model,
  json_extract(q.meta, '$.prompt_set_name') as prompt_set_name, null as source_figure_index,
  q.source as source,
  (select json_group_object(o.key, case when json_extract(o.value, '$.image_key') like 'http%'
      or json_extract(o.value, '$.image_key') like '/%' then json_extract(o.value, '$.image_key') else '/files/' || json_extract(o.value, '$.image_key') end)
    from json_each(q.options) o where json_extract(o.value, '$.image_key') is not null) as option_image_urls,
  q.visual_type as visual_type, q.sample_key as sample_key,
  json_extract(q.meta, '$.student_batch') as student_batch, 0 as figure_high_density,
  0 as concept_index, q.time_to_solve as time_to_solve, null as source_passages,
  q.quality_rating as quality_rating, '{}' as stem_image_urls,
  json_extract(q.meta, '$.figure_layout') as figure_layout,
  (select json_group_array(t.tag) from question_tags t where t.question_id = q.id) as tags,
  q.retired_at as retired_at, q.retired_by as retired_by, q.retire_reason as retire_reason,
  q.duplicate_of as duplicate_of, json_extract(q.meta, '$.stem_hash') as stem_hash,
  q.status as status
from questions q`;

const INSERT = `create trigger if not exists test_bank_questions_insert
instead of insert on test_bank_questions begin
  insert into questions (id, exam_id, subject, chapter_id, topic, class_level, question_type, stem,
    options, answer, explanation, images, difficulty, match_columns, visual_type, time_to_solve,
    quality_rating, source, status, retired_at, retired_by, retire_reason, duplicate_of, meta,
    sample_key, created_by, created_at, updated_at)
  values (
    new.id,
    coalesce((select e.id from exams e join chapters c on c.kb_id = e.kb_id where c.id = new.chapter_id limit 1), '${NEET}'),
    case lower(coalesce((select c.subject_name from chapters c where c.id = new.chapter_id), new.subject_name, 'other'))
      when 'botany' then 'biology' when 'zoology' then 'biology' when 'biology' then 'biology'
      when 'physics' then 'physics' when 'chemistry' then 'chemistry'
      when 'maths' then 'mathematics' when 'mathematics' then 'mathematics' else 'other' end,
    (select c.id from chapters c where c.id = new.chapter_id), new.topic_tag, new.class_name,
    case when new.question_type like 'assertion%' or new.question_type = 'reasoning' then 'assertion_reason'
      when new.question_type like 'match%' then 'match'
      when new.question_type like 'statement%' then 'statement' else 'mcq_single' end,
    new.question_text,
    coalesce((select json_group_array(json_patch(json_object('label', char(65 + o.key), 'text',
        case when o.type = 'text' then o.value
          else coalesce(json_extract(o.value, '$.text'), json_extract(o.value, '$.html'), '') end),
        coalesce((select json_object('image_key', case when p.value like '/files/%'
            then substr(p.value, 8) else p.value end)
          from json_each(case when json_valid(new.option_image_urls) then new.option_image_urls else '{}' end) p
          where p.key = cast(o.key as text) and p.type = 'text' and p.value <> ''), '{}')))
      from json_each(coalesce(new.options, '[]')) o), '[]'),
    case when new.correct_index is not null then json_object('index', new.correct_index) end,
    new.explanation,
    case when coalesce(new.figure_url, '') <> '' then json_array(
      case when new.figure_url like '/files/%' then substr(new.figure_url, 8) else new.figure_url end)
      else '[]' end,
    lower(new.difficulty),
    case when new.column_a is not null then
      json_object('a', json(new.column_a), 'b', json(coalesce(new.column_b, '[]'))) end,
    new.visual_type, new.time_to_solve, new.quality_rating,
    case when new.source like 'ai%' then 'ai' else 'kiwiteach' end,
    case when new.retired_at is not null then 'retired' else 'verified' end,
    new.retired_at, new.retired_by, new.retire_reason, new.duplicate_of,
    json_object('student_batch', coalesce(new.student_batch, 'regular'), 'stem_hash', new.stem_hash,
      'source_figure_url', new.source_figure_url, 'figure_layout', coalesce(new.figure_layout, 'auto'),
      'chapter_name', new.chapter_name),
    coalesce(new.sample_key, abs(random()) / 9223372036854775807.0),
    (select u.id from users u where u.id = new.user_id),
    coalesce(case when typeof(new.created_at) = 'integer' then new.created_at
      else unixepoch(new.created_at) end, unixepoch()),
    unixepoch());
  insert or ignore into question_exams (question_id, exam_id)
    select new.id, q.exam_id from questions q where q.id = new.id;
  insert or ignore into question_tags (question_id, tag)
    select new.id, j.value from json_each(case when json_valid(new.tags) then new.tags else '[]' end) j
    where j.type = 'text' and j.value <> '';
end`;

export async function installBankFixture(db: D1Database = env.DB) {
  await db.prepare(VIEW).run();
  await db.prepare(INSERT).run();
}
