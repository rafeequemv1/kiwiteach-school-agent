-- Migration 0094 copied every row of pyq_questions_neet into questions (same
-- ids, kept as legacy_id) and the API now reads only the new tables, so the
-- old table goes (decision 0028). Embeddings (source 'pyq') keep working: the
-- question ids did not change.
--
-- Figure import issues logged against the old columns are renamed to the new
-- ones; any that would repeat an existing issue, or whose column has no new
-- place (images are now R2 keys), are removed and found again by the next check.
update or ignore figure_import_issues
set field = case field
  when 'question_text' then 'stem'
  when 'choice_a' then 'options'
  when 'choice_b' then 'options'
  when 'choice_c' then 'options'
  when 'choice_d' then 'options'
  when 'image_url' then 'images'
  when 'source_figure_url' then 'images'
  else field end
where source = 'pyq';
delete from figure_import_issues
where source = 'pyq' and field not in ('stem', 'options', 'explanation', 'images');

drop index if exists pyq_questions_neet_year;
drop table if exists pyq_questions_neet;
