-- 1. Remove the "Rays Database" collection (id cc2250c0-2895-4736-ad2b-a9f744e00bed)
-- and every row that points at it, children before parents, so this works
-- whether or not foreign keys cascade. Other collections are not touched.
-- Running it again deletes nothing. Its files in R2 (rays-database-images/)
-- are removed by the operator, not here.

-- Mock test databases built on it, with their tests, questions and reports.
delete from b2c_mock_test_reports where mock_test_id in (
  select t.id from b2c_mock_tests t join b2c_mock_databases d on d.id = t.database_id
  where d.knowledge_base_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from b2c_mock_test_questions where mock_test_id in (
  select t.id from b2c_mock_tests t join b2c_mock_databases d on d.id = t.database_id
  where d.knowledge_base_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from b2c_mock_tests where database_id in (
  select id from b2c_mock_databases where knowledge_base_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from b2c_mock_databases where knowledge_base_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';

-- Bank questions in its chapters, and what points at them.
delete from question_review_marks where question_id in (
  select q.id from question_bank_neet q join chapters c on c.id = q.chapter_id
  where c.kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from question_flags where question_id in (
  select q.id from question_bank_neet q join chapters c on c.id = q.chapter_id
  where c.kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from class_test_questions where question_id in (
  select q.id from question_bank_neet q join chapters c on c.id = q.chapter_id
  where c.kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from question_usage where question_id in (
  select q.id from question_bank_neet q join chapters c on c.id = q.chapter_id
  where c.kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from question_enrich_log where question_id in (
  select q.id from question_bank_neet q join chapters c on c.id = q.chapter_id
  where c.kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
update reference_questions set promoted_question_id = null where promoted_question_id in (
  select q.id from question_bank_neet q join chapters c on c.id = q.chapter_id
  where c.kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from question_embeddings where source = 'bank' and question_id in (
  select q.id from question_bank_neet q join chapters c on c.id = q.chapter_id
  where c.kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from question_bank_neet where chapter_id in (
  select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');

-- Previous-year and reference questions filed under it, with their embeddings.
delete from question_embeddings where source = 'pyq' and question_id in (
  select id from pyq_questions_neet where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from pyq_questions_neet where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';
delete from question_embeddings where source = 'reference' and question_id in (
  select id from reference_questions where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed'
  or chapter_id in (select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed'));
delete from reference_questions where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed'
  or chapter_id in (select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from question_embeddings where chapter_id in (
  select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');

-- Generation: items, drafts, jobs, prompt versions and sets.
delete from kb_gen_items where job_id in (
  select id from kb_gen_jobs where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed')
  or chapter_id in (select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from kb_question_drafts where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed'
  or chapter_id in (select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from kb_gen_jobs where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';
update kb_question_drafts set prompt_set_id = null where prompt_set_id in (
  select id from kb_prompt_sets where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from kb_prompt_versions where set_id in (
  select id from kb_prompt_sets where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from kb_prompt_sets where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';

-- Files, study materials, chapter topics and school settings for its chapters.
delete from kb_files where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed'
  or chapter_id in (select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from study_materials where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed'
  or chapter_id in (select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from chapter_topics where chapter_id in (
  select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
delete from syllabus_exclusions where chapter_id in (
  select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
-- A school's own questions and chats keep existing; they only lose the chapter.
update school_questions set chapter_id = null where chapter_id in (
  select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');
update ai_chats set chapter_id = null where chapter_id in (
  select id from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed');

-- Access: grants and plans, then its chapters and the collection itself.
delete from question_bank_grants where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';
delete from plan_question_banks where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';
delete from chapters where kb_id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';
delete from knowledge_bases where id = 'cc2250c0-2895-4736-ad2b-a9f744e00bed';

-- 2. Bring back the one study material from the old app that has a file: the
-- NEET handwritten notes PDF for "Some Basic Concepts of Chemistry". The app
-- reads materials from the FILES bucket at study-materials/<kb>/<id>, so the
-- operator copies the PDF there from the archive (see the deploy notes). It
-- is added only if NEET exists; the chapter and author are kept only if they
-- exist; running it again adds nothing.
insert into study_materials (
  id, kb_id, chapter_id, kind, title, description, file_key, file_name,
  content_type, size_bytes, url, body, created_by, created_at, updated_at
)
select
  '7800bf71-8351-4e69-af14-8032a622a217',
  k.id,
  (select c.id from chapters c
   where c.id = '9cdf5a83-cdef-4bbc-a5b8-6c71cccabdcb' and c.kb_id = k.id),
  'pdf',
  'NEET handwritten study notes',
  null,
  'study-materials/dc034591-56e9-44cc-9218-a17e46d47e33/7800bf71-8351-4e69-af14-8032a622a217',
  'some-basic-concepts-of-chemistry.pdf',
  'application/pdf',
  1356330,
  null,
  null,
  (select u.id from users u where u.id = '52628492-04bd-4851-a442-4f1231f1db91'),
  1779588528,
  1779588569
from knowledge_bases k
where k.id = 'dc034591-56e9-44cc-9218-a17e46d47e33'
  and not exists (
    select 1 from study_materials where id = '7800bf71-8351-4e69-af14-8032a622a217');
