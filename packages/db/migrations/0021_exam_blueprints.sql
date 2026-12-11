-- Exam blueprints: the old app's exam paper profiles (exam_paper_profiles),
-- defined by KiwiTeach for every school. A blueprint names subjects with a
-- question count each, optional chapter weights and class filter, and the
-- paper's difficulty and question style mix; "Start from blueprint" in the
-- test creator turns it into chapter counts for one question collection.
--
-- spec (checked by the API, packages/shared/src/blueprints.ts):
--   { "subjects": [{ "subject": "Physics", "count": 45, "className": "11",
--                    "chapters": [{ "name": "Current Electricity", "weight": 2 }] }],
--     "difficulty": { "Easy": 30, "Medium": 50, "Hard": 20 },      -- percent
--     "styles": { "mcq": 70, "assertion": 10, "matching": 10, "statements": 10 },
--     "figureCount": 10 }
create table exam_blueprints (
  id text primary key check (length(id) = 36),
  name text not null check (length(name) between 1 and 120),
  description text check (description is null or length(description) <= 500),
  spec text not null check (json_valid(spec) and length(spec) <= 20000),
  sort_order integer not null default 0,
  updated_by text references users (id) on delete set null,
  created_at integer not null default (unixepoch()),
  updated_at integer not null default (unixepoch())
) strict;

-- The old app's profiles were made per collection by staff and none were kept,
-- so these three start the list: the current NEET, JEE Main and a CBSE unit test.
insert into exam_blueprints (id, name, description, spec, sort_order) values
(
  '6c0f5a3e-2d47-4b8e-9a51-0e7c3f1d2a01',
  'NEET (UG) full paper',
  '180 questions: 45 each from Physics, Chemistry, Botany and Zoology, Class 11 and 12, with the high-weight chapters counted twice.',
  json('{"subjects":[
    {"subject":"Physics","count":45,"chapters":[
      {"name":"Current Electricity","weight":2},
      {"name":"Electrostatic Potential and Capacitance","weight":2},
      {"name":"Ray Optics and Optical Instruments","weight":2},
      {"name":"Semiconductor Electronics: Materials, Devices and Simple Circuits","weight":2},
      {"name":"Moving Charges and Magnetism","weight":2}]},
    {"subject":"Chemistry","count":45,"chapters":[
      {"name":"Chemical Bonding and Molecular Structure","weight":2},
      {"name":"Coordination Compounds","weight":2},
      {"name":"Equilibrium","weight":2},
      {"name":"Organic Chemistry: Some Basic Principles and Techniques","weight":2},
      {"name":"The d- and f-Block Elements","weight":2}]},
    {"subject":"Botany","count":45,"chapters":[
      {"name":"Principles of Inheritance and Variation","weight":2},
      {"name":"Molecular Basis of Inheritance","weight":2},
      {"name":"Plant Kingdom","weight":2},
      {"name":"Cell: The Unit of Life","weight":2}]},
    {"subject":"Zoology","count":45,"chapters":[
      {"name":"Human Reproduction","weight":2},
      {"name":"Animal Kingdom","weight":2},
      {"name":"Biotechnology: Principles and Processes","weight":2},
      {"name":"Human Health and Disease","weight":2}]}],
  "difficulty":{"Easy":30,"Medium":50,"Hard":20},
  "styles":{"mcq":70,"assertion":10,"matching":10,"statements":10},
  "figureCount":15}'),
  1
),
(
  '6c0f5a3e-2d47-4b8e-9a51-0e7c3f1d2a02',
  'JEE Main paper',
  '75 questions: 25 each from Physics, Chemistry and Mathematics, harder than NEET.',
  json('{"subjects":[
    {"subject":"Physics","count":25},
    {"subject":"Chemistry","count":25},
    {"subject":"Mathematics","count":25}],
  "difficulty":{"Easy":20,"Medium":50,"Hard":30},
  "styles":{"mcq":100},
  "figureCount":5}'),
  2
),
(
  '6c0f5a3e-2d47-4b8e-9a51-0e7c3f1d2a03',
  'CBSE unit test (Class 12 Science)',
  '30 questions from Class 12: 10 each from Physics, Chemistry and Biology, mostly easy and medium.',
  json('{"subjects":[
    {"subject":"Physics","count":10,"className":"12"},
    {"subject":"Chemistry","count":10,"className":"12"},
    {"subject":"Biology","count":10,"className":"12"}],
  "difficulty":{"Easy":40,"Medium":45,"Hard":15},
  "styles":{"mcq":80,"assertion":20},
  "figureCount":3}'),
  3
);
