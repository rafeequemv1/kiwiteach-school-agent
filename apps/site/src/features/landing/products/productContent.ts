import type React from 'react';

/**
 * Copy + SEO packs for the KiwiTeach product pages.
 * Kept free of React components (icons live in the page files) so LandingSeoHelmet can import
 * FAQs and meta without pulling page chunks into the marketing shell bundle.
 */

export interface ProductFeature {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}

export interface ProductStep {
  kicker: string;
  title: string;
  description: string;
}

export interface ProductStat {
  label: string;
  value: string;
  hint?: string;
}

export interface ProductFaq {
  question: string;
  answer: string;
}

export interface ProductSeoPack {
  /** <title> without the "| KiwiTeach" suffix. */
  title: string;
  description: string;
  keywords: string;
  ogImageAlt: string;
  /** Short, definitional sentence for structured data + GEO answer boxes. */
  definition: string;
  applicationCategory: string;
  operatingSystem: string;
  faqs: readonly ProductFaq[];
}

/* ------------------------------------------------------------------ */
/* KiwiScan — OMR scanner app                                          */
/* ------------------------------------------------------------------ */

export const KIWISCAN_ACCENT = '#7c3aed';

export const KIWISCAN_FAQS: readonly ProductFaq[] = [
  {
    question: 'What is KiwiScan?',
    answer:
      'KiwiScan is an OMR (optical mark recognition) answer-sheet scanner app for teachers, schools, and coaching centres. You create an exam with its answer key, print the matching bubble sheet, and scan filled sheets with your phone camera. Each sheet is graded on the device in about a second and the results are stored per exam.',
  },
  {
    question: 'Do I need a special OMR scanner machine?',
    answer:
      'No. KiwiScan replaces the dedicated OMR machine with your phone camera. The sheets are ordinary A4 printouts from a normal printer or photocopier; the app finds the sheet corners and reads the bubbles from the photo.',
  },
  {
    question: 'Does KiwiScan work offline?',
    answer:
      'Yes. The scanning and grading pipeline runs fully on the device using OpenCV, so you can scan in an exam hall or staff room without internet. Cloud sync to your KiwiTeach account is optional and happens when you are back online.',
  },
  {
    question: 'How many questions and options does a sheet support?',
    answer:
      'KiwiScan sheets are generated per exam, so the sheet always matches the paper. Typical NEET-style papers with 4 options and long sheets such as 180 or 200 questions are supported, along with shorter class tests. Options A–D or A–E and a numeric roll-number block are printed automatically.',
  },
  {
    question: 'How accurate is phone-camera OMR scanning?',
    answer:
      'Accuracy depends on print quality and marking, and KiwiScan is built for real classroom sheets: it corrects tilt and perspective, normalises lighting, and flags ambiguous rows (double marks, faint fills, blanks) for a quick manual check instead of guessing. You always see the detected answers overlaid on the sheet before you accept a result.',
  },
  {
    question: 'Can I scan many sheets quickly?',
    answer:
      'Yes. Batch mode keeps the camera open and auto-captures sheet after sheet, so a class set of 40–60 sheets is typically done in a few minutes. Each capture is matched to a student by the roll-number block on the sheet.',
  },
  {
    question: 'Does it support negative marking and section-wise marks?',
    answer:
      'Yes. Each exam has its own marking scheme — marks per correct answer, negative marks per wrong answer, and zero for unattempted — and you can organise questions into subjects or sections to see section-wise scores.',
  },
  {
    question: 'How do I get the results out of the app?',
    answer:
      'Every exam has a results table with score, rank, and per-question responses. Export the sheet as CSV or Excel for your school records, or share the summary with colleagues and parents directly from the phone.',
  },
  {
    question: 'Which platforms is KiwiScan available on?',
    answer:
      'KiwiScan is built with Flutter and ships for Android first, with iOS and Windows builds from the same codebase. Ask us for the current download link for your platform.',
  },
  {
    question: 'How does KiwiScan connect with the KiwiTeach web platform?',
    answer:
      'Papers generated in KiwiTeach Test Studio can carry their answer key into KiwiScan, and scanned scores can flow back into class reports. Sign in with the same KiwiTeach account to keep exams, students, and results together.',
  },
];

export const KIWISCAN_SEO: ProductSeoPack = {
  title: 'KiwiScan — OMR scanner app for teachers & schools',
  description:
    'KiwiScan is a mobile OMR answer-sheet scanner: print bubble sheets, scan them with your phone camera, and grade a class set offline in minutes. Negative marking, batch scanning, roll-number matching, CSV/Excel export, and sync with KiwiTeach.',
  keywords:
    'OMR scanner app, OMR sheet scanner mobile, OMR answer sheet checker, MCQ grading app, bubble sheet scanner Android, NEET OMR evaluation app, exam sheet scanner for teachers, KiwiScan, KiwiTeach, offline OMR scanner India',
  ogImageAlt: 'KiwiScan OMR scanner app grading a bubble sheet with a phone camera',
  definition:
    'KiwiScan is an OMR answer-sheet scanner app that lets teachers print bubble sheets and grade them with a phone camera, fully offline, with negative marking, batch scanning, and CSV export.',
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Android, iOS, Windows',
  faqs: KIWISCAN_FAQS,
};

export const KIWISCAN_STEPS: readonly ProductStep[] = [
  {
    kicker: 'Set up',
    title: 'Create the exam and answer key',
    description:
      'Name the exam, choose the number of questions and options, set marks and negative marks, and enter the key by tapping bubbles or importing from KiwiTeach.',
  },
  {
    kicker: 'Print',
    title: 'Generate the matching OMR sheet',
    description:
      'KiwiScan produces a print-ready A4 PDF with corner markers, a roll-number block, and exactly the rows your paper needs. Print or photocopy as many as you want.',
  },
  {
    kicker: 'Scan',
    title: 'Point the camera, keep going',
    description:
      'Hold the phone over each filled sheet. The app locks on, reads the bubbles, and shows the detected answers overlaid on the sheet. Batch mode moves to the next sheet automatically.',
  },
  {
    kicker: 'Review',
    title: 'Check flags, export results',
    description:
      'Ambiguous rows are highlighted for a one-tap fix. Then open the results table — score, rank, per-question analysis — and export CSV/Excel or share.',
  },
];

export const KIWISCAN_STATS: readonly ProductStat[] = [
  { label: 'Grading time', value: '~1 s / sheet', hint: 'On-device OpenCV, no upload' },
  { label: 'Internet needed', value: 'None', hint: 'Sync later, optionally' },
  { label: 'Sheet source', value: 'Any printer', hint: 'Plain A4 PDF, photocopy-safe' },
  { label: 'Marking', value: '+ / − / 0', hint: 'Per-exam scheme and sections' },
];

export const KIWISCAN_COMPARISON = [
  {
    aspect: 'Hardware',
    left: 'Dedicated OMR machine, special pre-printed sheets, one fixed location.',
    right: 'Any Android phone; plain A4 sheets printed from the app.',
  },
  {
    aspect: 'Time for 60 sheets',
    left: '45–90 minutes of manual key-matching, or waiting for the office scanner.',
    right: 'A few minutes in batch mode, right after the test ends.',
  },
  {
    aspect: 'Errors',
    left: 'Fatigue mistakes; no record of how each answer was read.',
    right: 'Detected marks overlaid on the sheet; ambiguous rows flagged for a human decision.',
  },
  {
    aspect: 'Records',
    left: 'Paper registers, retyped into Excel later.',
    right: 'Per-exam results with rank and per-question stats; CSV/Excel export in one tap.',
  },
] as const;

/* ------------------------------------------------------------------ */
/* KiwiTable — school timetable & substitution                          */
/* ------------------------------------------------------------------ */

export const KIWITABLE_ACCENT = '#35c3ae';

export const KIWITABLE_FAQS: readonly ProductFaq[] = [
  {
    question: 'What is KiwiTable?',
    answer:
      'KiwiTable is a school timetable and substitution management app. Principals and timetable in-charges set up classes, subjects, and teachers once; KiwiTable generates a clash-free timetable, handles daily substitutions when teachers are absent, and gives every teacher a personal schedule on their phone.',
  },
  {
    question: 'How does the timetable generator avoid clashes?',
    answer:
      'The generator places each class–subject allotment period by period while checking that no teacher is in two rooms at once, that class-wise subject loads are met, and that periods are spread across the week (balanced looping) rather than stacked. Remaining periods to place are shown live so nothing is silently dropped.',
  },
  {
    question: 'How does daily substitution work?',
    answer:
      'Mark the absent teachers for the day (or a recurring weekday). KiwiTable lists every affected period and proposes a substitute from the teachers who are actually free then, ranked by fairness: teachers who have lost periods and covered fewer classes this month come first, and consecutive-period limits are respected. Apply everything in one tap or adjust individual slots.',
  },
  {
    question: 'Can I block a teacher from being used as a substitute?',
    answer:
      'Yes. Engagement blocks mark a teacher as busy for meetings, exam duty, or other activities for specific periods, and a teacher can be excluded from substitution altogether. Blocked teachers are never proposed for those slots.',
  },
  {
    question: 'How do teachers see their timetable?',
    answer:
      'Each teacher gets a short teacher code and opens the teacher view to see “My schedule” for the day and the week, including any substitution assigned to them. No timetable printouts on the notice board are needed, though you can still print grids.',
  },
  {
    question: 'Can I import my existing staff list?',
    answer:
      'Yes. Upload a CSV with teacher names, phone numbers, and optional codes; KiwiTable generates unique teacher codes automatically for anyone without one. Subjects come from a built-in catalogue you can extend.',
  },
  {
    question: 'What reports can I export or print?',
    answer:
      'Class-wise and teacher-wise timetables as Excel-style grids or a flat CSV with period timings, plus a substitution register for any day or month. Everything downloads from the Print page.',
  },
  {
    question:
      'Does KiwiTable handle multiple buildings, lunch breaks, and different period timings?',
    answer:
      'Yes. Settings hold period start times, lunch start and end, building or block names, and monthly load targets per teacher. Primary, high school, and higher secondary sections can be managed together and filtered separately during substitution.',
  },
  {
    question: 'Is KiwiTable connected to KiwiTeach?',
    answer:
      'KiwiTable is part of the KiwiTeach family of school tools. Schools can use it on its own or alongside KiwiTeach assessments and KiwiScan OMR grading; a shared school account keeps staff and class lists consistent across the tools.',
  },
];

export const KIWITABLE_SEO: ProductSeoPack = {
  title: 'KiwiTable — school timetable & substitution management app',
  description:
    'KiwiTable generates a clash-free school timetable, manages daily teacher substitutions fairly, and gives every teacher a personal schedule. Classes, subjects, allotments, engagement blocks, CSV import, and Excel/print exports — end-to-end school scheduling.',
  keywords:
    'school timetable software, timetable generator for schools, teacher substitution app, substitution management school, class timetable maker, teacher schedule app India, school management scheduling, KiwiTable, KiwiTeach',
  ogImageAlt: 'KiwiTable school timetable with an automatic substitution being assigned',
  definition:
    'KiwiTable is a school timetable and substitution app that generates clash-free timetables, assigns fair daily substitutes for absent teachers, and shows each teacher their own schedule.',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web, Android, iOS',
  faqs: KIWITABLE_FAQS,
};

export const KIWITABLE_STEPS: readonly ProductStep[] = [
  {
    kicker: 'Set up',
    title: 'Add classes, subjects, and teachers',
    description:
      'Create standards and sections, pick subjects from the catalogue, and import your staff list from CSV. Teacher codes are generated for you.',
  },
  {
    kicker: 'Allot',
    title: 'Decide who teaches what, and how often',
    description:
      'For every class, choose the subjects it needs, set periods per week, and assign teachers. Mark class teachers and see periods left to place at a glance.',
  },
  {
    kicker: 'Generate',
    title: 'Build the timetable in one run',
    description:
      'Anti-conflict placement, balanced looping across the week, and staff optimisation. Fine-tune class-wise or teacher-wise afterwards.',
  },
  {
    kicker: 'Run daily',
    title: 'Substitute, notify, print',
    description:
      'Mark absences, apply the fair substitution plan, and let teachers see changes in their own schedule. Export registers and grids whenever the office asks.',
  },
];

export const KIWITABLE_STATS: readonly ProductStat[] = [
  {
    label: 'Generation',
    value: '3 checks',
    hint: 'Anti-conflict · balanced looping · staff optima',
  },
  { label: 'Substitution', value: 'Fair by design', hint: 'Lost periods − covers priority' },
  { label: 'Views', value: 'School · class · teacher', hint: 'Same data, right lens' },
  { label: 'Exports', value: 'Excel · CSV · print', hint: 'Grids and registers' },
];

export const KIWITABLE_COMPARISON = [
  {
    aspect: 'Building the timetable',
    left: 'Days on a whiteboard or spreadsheet; clashes found by teachers on Monday.',
    right: 'Generated in one run with clash checks; edit class-wise or teacher-wise.',
  },
  {
    aspect: 'Morning substitutions',
    left: 'Whoever is nearest the staff room; the same few teachers cover every time.',
    right: 'Free teachers ranked by fairness and load; one tap to apply and notify.',
  },
  {
    aspect: 'Informing staff',
    left: 'Notice board, WhatsApp forwards, and verbal reminders.',
    right: 'Every teacher opens their own schedule; substitutions appear in it.',
  },
  {
    aspect: 'Records for the office',
    left: 'Registers retyped for inspections and salary adjustments.',
    right: 'Substitution register and timetable grids export to Excel/CSV.',
  },
] as const;
