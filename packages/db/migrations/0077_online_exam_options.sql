-- Online exams: per-option shuffling and folders (decision 0008).
--
-- shuffle_options: each student sees every question's options in their own
-- order, fixed per attempt; answers are mapped back before grading, so the
-- answer key and stored answers keep the published order.
alter table online_exams add column shuffle_options integer not null default 0
  check (shuffle_options in (0, 1));

-- Online exams share the class test explorer's folders (one tree per school,
-- as the old dashboard did); deleting a folder moves its exams back to the top.
alter table online_exams add column folder_id text
  references class_test_folders (id) on delete set null;
create index online_exams_folder on online_exams (school_id, folder_id);
