import { describe, expect, it } from 'vitest';
import { madeKindOf } from './made-kinds';
import { parseActivity, parseDescriptive, parseFlashcards, parseLessonPlan } from './parse-skills';

describe('flash cards', () => {
  it('reads the Q/A/Hint format the prompt asks for', () => {
    const deck = parseFlashcards(
      '# Atoms\nQ: What is an atom?\nA: The smallest particle\nof an element.\nHint: Greek\n\nQ: Charge on an electron?\nA: Negative\n\nQ: No answer here',
    );
    expect(deck.title).toBe('Atoms');
    expect(deck.cards).toEqual([
      { front: 'What is an atom?', back: 'The smallest particle of an element.', hint: 'Greek' },
      { front: 'Charge on an electron?', back: 'Negative', hint: '' },
    ]);
  });
  it('takes the old JSON shape and simple "term | definition" lists', () => {
    expect(
      parseFlashcards(
        '{"title":"Cells","cards":[{"front":"Cell","back":"Unit of life"},{"q":"x"}]}',
      ),
    ).toEqual({ title: 'Cells', cards: [{ front: 'Cell', back: 'Unit of life', hint: '' }] });
    expect(parseFlashcards('[{"question":"A","answer":"B","hint":"C"}]').cards).toEqual([
      { front: 'A', back: 'B', hint: 'C' },
    ]);
    expect(parseFlashcards('1. Mitosis | Cell division\n2. Osmosis — Water moves').cards).toEqual([
      { front: 'Mitosis', back: 'Cell division', hint: '' },
      { front: 'Osmosis', back: 'Water moves', hint: '' },
    ]);
    expect(parseFlashcards('{broken').cards).toEqual([]);
  });
});

describe('lesson plan', () => {
  it('reads the title, details, sections and timed activities', () => {
    const plan = parseLessonPlan(
      '# Atoms\nClass: 9 | Subject: Science | Duration: 40 min\n## Objectives\n- Name the particles\n## Materials\n- Chart\n## Activities\n- 5 min | Warm-up | Ask a question\n- 30 min | Teaching | Draw it\n- Closure (5 min): Recap\n## Assessment\n- Exit ticket\n## Homework\n- Exercise 1\n## Differentiation\n- Extra help',
    );
    expect(plan).toMatchObject({
      title: 'Atoms',
      className: '9',
      subject: 'Science',
      duration: 40,
      objectives: ['Name the particles'],
      materials: ['Chart'],
      assessment: ['Exit ticket'],
      homework: ['Exercise 1'],
      extra: [{ heading: 'Differentiation', items: ['Extra help'] }],
    });
    expect(plan.activities).toEqual([
      { minutes: 5, name: 'Warm-up', detail: 'Ask a question' },
      { minutes: 30, name: 'Teaching', detail: 'Draw it' },
      { minutes: 5, name: 'Closure', detail: 'Recap' },
    ]);
  });
  it('adds up the minutes when no duration is given, and reads the old JSON', () => {
    expect(
      parseLessonPlan('# A\n## Procedure\n- 10 min: Warm-up: x\n- 15 mins Main').duration,
    ).toBe(25);
    const old = parseLessonPlan(
      '{"title":"Cells","durationMinutes":40,"sections":[{"heading":"Learning objectives","body":"- Know cells"},{"heading":"Warm-up","body":"Ask","durationMinutes":5}]}',
    );
    expect(old).toMatchObject({ title: 'Cells', duration: 40, objectives: ['Know cells'] });
    expect(old.activities).toEqual([{ minutes: 5, name: 'Warm-up', detail: 'Ask' }]);
    expect(parseActivity('Group work: build a model')).toEqual({
      minutes: null,
      name: 'Group work',
      detail: 'build a model',
    });
  });
});

describe('descriptive paper', () => {
  it('reads sections, marks, multi-line questions and the marking scheme', () => {
    const paper = parseDescriptive(
      '# Atoms test\nClass: 9 | Subject: Science | Time: 45 min\n## Section A: Short answer\n1. [2] Define an isotope.\nAnswer: Definition (1); example (1)\n2. Name two particles. (3 marks)\n(a) in the nucleus\nAnswer: Proton (1)\n1. Neutron (1)\n2. Electron (1)\n## Section B: Long answer\n3. [5] Describe the Bohr model.\nAnswer: Orbits (2); diagram (3)',
    );
    expect(paper).toMatchObject({
      title: 'Atoms test',
      className: '9',
      subject: 'Science',
      time: '45 min',
      totalMarks: 10,
    });
    expect(paper.sections.map((s) => s.title)).toEqual([
      'Section A: Short answer',
      'Section B: Long answer',
    ]);
    expect(paper.sections[0]?.questions).toEqual([
      { n: 1, marks: 2, text: 'Define an isotope.', answer: 'Definition (1); example (1)' },
      {
        n: 2,
        marks: 3,
        text: 'Name two particles.\n(a) in the nucleus',
        answer: 'Proton (1)\n1. Neutron (1)\n2. Electron (1)',
      },
    ]);
  });
  it('reads the old JSON questions and survives nonsense', () => {
    const paper = parseDescriptive(
      '{"questions":[{"text":"<p>Why?</p>","marks":4,"explanation":"Because"}]}',
    );
    expect(paper.sections[0]?.questions).toEqual([
      { n: 1, marks: 4, text: 'Why?', answer: 'Because' },
    ]);
    expect(parseDescriptive('just words').sections).toEqual([]);
  });
});

describe('fence names', () => {
  it('accepts the names models use', () => {
    expect(madeKindOf('flashcards')).toBe('flashcards');
    expect(madeKindOf('flash-cards')).toBe('flashcards');
    expect(madeKindOf('lesson_plan')).toBe('lessonplan');
    expect(madeKindOf('Descriptive')).toBe('descriptive');
    expect(madeKindOf('slide')).toBe('slides');
    expect(madeKindOf('mind-map')).toBe('mindmap');
    expect(madeKindOf('python')).toBeNull();
  });
});
