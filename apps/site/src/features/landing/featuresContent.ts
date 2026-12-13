/**
 * Reader-facing copy for the public Features page.
 * Plain language — what each area helps teachers, students, and schools do.
 */

export type FeatureHighlight = {
  title: string;
  description: string;
};

export type FeatureCategory = {
  id: string;
  title: string;
  /** Short line under the title in the left nav */
  navHint: string;
  /** Who this is mainly for */
  audience: string;
  /** Opening paragraph for the category */
  summary: string;
  highlights: FeatureHighlight[];
};

export const FEATURES_PAGE_INTRO = {
  title: 'What KiwiTeach helps you do',
  description:
    'From planning lessons to forging papers, reviewing question quality, running mocks, and seeing where your batch needs help — here is how KiwiTeach fits into a real teaching week. Teachers use the web app; students can practise on the web or on the mobile app.',
};

export const FEATURES_WHATS_NEW = [
  {
    title: 'School Agent',
    description:
      'Ask a teaching assistant to draft lessons, tests, and follow-ups in plain language.',
  },
  {
    title: 'Test Forge with figures',
    description:
      'Generate NEET-style papers from your syllabus, including biology figures where they belong.',
  },
  {
    title: 'NEET PYQ by year',
    description:
      'A page for every NEET year from 2011 to 2026: sign in to attend the paper online and review answers.',
  },
  {
    title: 'Question-bank review',
    description: 'Reviewers flag, edit, and revisit past reviews by chapter, subject, and day.',
  },
];

export const FEATURE_CATEGORIES: FeatureCategory[] = [
  {
    id: 'plan-teach',
    title: 'Plan and teach with less prep stress',
    navHint: 'Lessons & syllabus',
    audience: 'Teachers',
    summary:
      'Spend less time formatting and more time in class. KiwiTeach helps you turn syllabus topics into lesson-ready material and keeps everything aligned to what you actually teach.',
    highlights: [
      {
        title: 'AI lesson plans',
        description:
          'Draft structured lesson plans from your chapters and topics. Edit, save, and reuse instead of starting from a blank doc every week.',
      },
      {
        title: 'Syllabus-aligned workspace',
        description:
          'Pick class, subject, and chapter — your tests and practice sets stay tied to what is on the board, not random internet MCQs.',
      },
      {
        title: 'Study materials library',
        description:
          'Store and share reference PDFs and notes so your faculty works from the same source material.',
      },
    ],
  },
  {
    id: 'create-tests',
    title: 'Create tests in minutes, not weekends',
    navHint: 'Test creation',
    audience: 'Teachers',
    summary:
      'Build NEET-style papers with the difficulty mix you want. Generate from your question bank, preview, print, or assign online — without copying questions by hand.',
    highlights: [
      {
        title: 'Test Studio',
        description:
          'Choose chapters, set Easy / Medium / Hard balance, and generate a full paper in a few clicks. Skim, tweak, and ship.',
      },
      {
        title: 'Question bank',
        description:
          'Thousands of curated MCQs with topics, difficulty, and NEET-style formats — assertion–reason, matching, and more.',
      },
      {
        title: 'Print-ready papers',
        description:
          'Export clean PDFs for classroom tests. Same paper can become an online exam when you are ready.',
      },
      {
        title: 'AI-assisted drafting',
        description:
          'Use AI as a copilot to draft questions and papers — you stay in control of what goes to students.',
      },
      {
        title: 'Test Forge with figures',
        description:
          'Forge papers from the question bank with syllabus-fit checks. Biology chapters can include figures so students practise with diagrams, not only text.',
      },
      {
        title: 'PYQ-aware generation',
        description:
          'Pull style and topic DNA from previous-year papers so new mocks feel like the real exam, not a random MCQ dump.',
      },
    ],
  },
  {
    id: 'school-agent',
    title: 'School Agent — a teaching assistant in chat',
    navHint: 'School Agent',
    audience: 'Teachers',
    summary:
      'Describe what you need in ordinary language. School Agent drafts lesson notes, practice sets, and follow-up work from your chapters — then you edit and send.',
    highlights: [
      {
        title: 'Chat, then assign',
        description:
          'Ask for a lesson plan, a 20-mark quiz, or a remedial worksheet. Review the draft in the same workspace before students see it.',
      },
      {
        title: 'Tied to your syllabus',
        description:
          'The agent works from the class, subject, and chapter you pick — not generic internet questions.',
      },
      {
        title: 'Forge from conversation',
        description:
          'Turn a chat request into a forged paper or question set, with the same Easy / Medium / Hard controls you already use.',
      },
    ],
  },
  {
    id: 'run-exams',
    title: 'Run exams — on paper or on screen',
    navHint: 'Online & OMR',
    audience: 'Teachers & schools',
    summary:
      'Schedule timed online exams for your class or run traditional OMR sheets. One place to create, deliver, and collect results.',
    highlights: [
      {
        title: 'Scheduled online exams',
        description:
          'Set date, duration, and class. Students get a proper exam console with timer, question palette, and autosave.',
      },
      {
        title: 'OMR upload & scoring',
        description:
          'Print bubble sheets, scan uploads, and get class summaries without manual tallying.',
      },
      {
        title: 'Release answers when you choose',
        description:
          'After the exam ends, open solutions for review — or keep questions visible without the key until you decide.',
      },
      {
        title: 'Integrity-friendly delivery',
        description:
          'Online sessions support draft saving and clear exam rules so students can focus on the paper, not the tech.',
      },
    ],
  },
  {
    id: 'student-practice',
    title: 'Give students serious practice',
    navHint: 'Mocks & PYQ',
    audience: 'Students',
    summary:
      'Students practise with multi-chapter mocks and previous-year papers — on the web or on the KiwiTeach student app — with scoring and review built in.',
    highlights: [
      {
        title: 'Multi-chapter mock tests',
        description:
          'Students pick subjects and chapters; KiwiTeach pulls balanced questions from the bank for realistic practice.',
      },
      {
        title: 'NEET PYQ practice',
        description:
          'Year-wise previous papers (2011–2026) as cards. Years that are not yet uploaded stay inactive with a Coming soon label.',
      },
      {
        title: 'Public mock tests',
        description:
          'Timed entrance-style mocks with +4/−1 marking and a saved score report. New public mocks are coming soon on the Mock test page.',
      },
      {
        title: 'Instant scorecard',
        description:
          'See attempted, correct, wrong, and accuracy right after a practice session — no waiting on a teacher to tabulate.',
      },
      {
        title: 'Review answers (mobile)',
        description:
          'After a mock, walk through each question: your pick, the correct option, and explanation when available.',
      },
      {
        title: 'Student mobile app',
        description:
          'Online exams and mock practice on phone or browser — same account, same assigned tests.',
      },
    ],
  },
  {
    id: 'insights',
    title: 'See where your batch stands',
    navHint: 'Reports & roster',
    audience: 'Teachers',
    summary:
      'Know which chapters hurt before the next mock. Track students, assignments, and results without spreadsheets.',
    highlights: [
      {
        title: 'Class and student reports',
        description:
          'Performance snapshots so you can plan remedial classes around real weak spots, not guesswork.',
      },
      {
        title: 'Student roster',
        description:
          'Add students, assign classes, and import lists — everyone sees the right exams for their batch.',
      },
      {
        title: 'Per-student drill-down',
        description:
          'Open a student profile to see how they did on papers and online tests over time.',
      },
      {
        title: 'Question usage tracking',
        description:
          'Avoid repeating the same questions across mocks — the system remembers what a class has already seen.',
      },
    ],
  },
  {
    id: 'schools',
    title: 'Built for schools and coaching centres',
    navHint: 'Institutes & admin',
    audience: 'Schools & admins',
    summary:
      'Multiple teachers, batches, and centres under one roof — with roles, branding, and control over who sees what.',
    highlights: [
      {
        title: 'Institute & class structure',
        description:
          'Organise businesses, centres, and batches so each teacher works in the right scope.',
      },
      {
        title: 'Roles and permissions',
        description:
          'Teachers, reviewers, school admins, and students each get the tools they need — nothing extra.',
      },
      {
        title: 'Your branding',
        description:
          'Logo and colours on the platform so it feels like your institute, not a generic tool.',
      },
      {
        title: 'Quality review workflow',
        description:
          'Reviewers check question quality, flag issues, and edit stems or options before material reaches classrooms.',
      },
      {
        title: 'Past reviews for reviewers',
        description:
          'Reviewers reopen their own marked questions by day, chapter, and subject — then update the item or the review mark.',
      },
    ],
  },
];

export const FEATURES_CTA = {
  title: 'Ready to try it in your classroom?',
  body: 'Create a free account, explore with your syllabus, and run your first practice set in minutes.',
  primaryLabel: 'Sign up free',
  secondaryLabel: 'Log in',
  loggedInTitle: 'You are already signed in',
  loggedInBody: 'Open your dashboard to create tests, schedule exams, or check student progress.',
  dashboardLabel: 'Go to dashboard',
};
