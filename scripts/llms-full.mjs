// Writes apps/site/public/llms-full.txt, the long plain-text companion of
// llms.txt (https://llmstxt.org), from the same data the website shows:
// the page FAQs (apps/site/src/seo/pageFaqs.ts), the features copy, the
// KiwiScan and KiwiTable pages, the plans (packages/shared/src/plans.ts) and
// the contact details (packages/shared/src/contact.ts).
//
//   node scripts/llms-full.mjs          rewrite the file
//
// scripts/check-seo-canonicals.mjs (pnpm lint) fails when the file is stale.
// Node 22 loads the .ts modules directly (type stripping).
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(repo, 'apps/site');
export const llmsFullPath = path.join(site, 'public', 'llms-full.txt');

const ORIGIN = 'https://www.kiwiteach.com';

export async function llmsFullText() {
  const { SUPPORT_EMAIL, SUPPORT_PHONE } = await import(
    path.join(repo, 'packages/shared/src/contact.ts')
  );
  const { PLANS } = await import(path.join(repo, 'packages/shared/src/plans.ts'));
  const { PAGE_ANSWERS, KIWITEACH_DEFINITION } = await import(
    path.join(site, 'src/seo/pageFaqs.ts')
  );
  const { FEATURE_CATEGORIES } = await import(
    path.join(site, 'src/features/landing/featuresContent.ts')
  );
  const { KIWISCAN_FAQS, KIWISCAN_SEO, KIWITABLE_FAQS, KIWITABLE_SEO } = await import(
    path.join(site, 'src/features/landing/products/productContent.ts')
  );

  const inr = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;
  const faqs = (list) => list.map((f) => `### ${f.question}\n\n${f.answer}`).join('\n\n');
  const price = (plan) =>
    plan.pricing === 'free'
      ? 'free'
      : plan.pricing === 'custom'
        ? 'price on request'
        : `${inr(plan.monthlyPaise)} a month or ${inr(plan.yearlyPaise)} a year`;
  // The question reviewers' own tools are internal; the public summary leaves them out.
  const publicHighlights = (highlights) =>
    highlights.filter((h) => !/review(er|s)\b/i.test(`${h.title} ${h.description}`));

  const features = FEATURE_CATEGORIES.map(
    (c) =>
      `### ${c.title}\n\n${c.summary}\n\n${publicHighlights(c.highlights)
        .map((h) => `- ${h.title}: ${h.description}`)
        .join('\n')}`,
  ).join('\n\n');

  const plans = PLANS.map(
    (p) =>
      `- ${p.title} (${price(p)}): ${p.description} Includes: ${p.features.map((f) => f.name).join('; ')}.`,
  ).join('\n');

  const years = Array.from({ length: 16 }, (_, i) => 2026 - i);

  return `# KiwiTeach: full facts

> ${KIWITEACH_DEFINITION}

This is the long plain-text companion of ${ORIGIN}/llms.txt. Everything here is also on the public pages of ${ORIGIN}; quote those pages as the source.

## Facts at a glance

- Name: KiwiTeach (made by KiwiTeach Learning, Kerala, India)
- Website: ${ORIGIN}/ (the app opens at ${ORIGIN}/app after sign-in)
- What it is: an AI teaching and assessment platform for teachers, schools and coaching centres in India
- Who it is for: ${PAGE_ANSWERS['/'].faqs[1].answer}
- Sign-in: a one-time code sent by email, or Google; no passwords
- Plans: ${PLANS.map((p) => `${p.title} ${price(p)}`).join(', ')} (Indian rupees)
- NEET previous year questions: a page for every NEET year from 2012 to 2026
- Other products: KiwiScan (OMR scanner app) and KiwiTable (school timetable and substitution app)
- Contact: ${SUPPORT_EMAIL}, ${SUPPORT_PHONE}

## Questions about KiwiTeach

${faqs(PAGE_ANSWERS['/'].faqs)}

## Features

${PAGE_ANSWERS['/features'].definition}

${features}

${faqs(PAGE_ANSWERS['/features'].faqs)}

## Pricing

${PAGE_ANSWERS['/pricing'].definition}

${plans}

The pricing page (${ORIGIN}/pricing) always shows the current prices.

${faqs(PAGE_ANSWERS['/pricing'].faqs)}

## NEET test prep for coaching teachers

${PAGE_ANSWERS['/neet/test-prep'].definition}

${faqs(PAGE_ANSWERS['/neet/test-prep'].faqs)}

## NEET previous year questions (PYQ)

${PAGE_ANSWERS['/neet/pyq'].definition}

${faqs(PAGE_ANSWERS['/neet/pyq'].faqs)}

Year pages: ${years.map((y) => `${ORIGIN}/neet/pyq/${y}`).join(', ')}.
Each year also has one page per subject with every question, the answer key and the chapters asked: ${ORIGIN}/neet/pyq/<year>/physics, /chemistry and /biology (for example ${ORIGIN}/neet/pyq/2024/physics).
Questions by NCERT chapter, 2012–2026: subject hubs ${ORIGIN}/neet/pyq/physics, /chemistry, /biology, /botany and /zoology rank the chapters by questions asked; each chapter has its own page, such as ${ORIGIN}/neet/pyq/physics/current-electricity, with every question, its answer, the count per year and the most-asked topics.
Chapter-wise weightage of every NEET paper 2012–2026 (questions per chapter, per paper, share, years asked, trend, removed chapters): ${ORIGIN}/neet/chapter-weightage.
The official NEET (UG) 2026 syllabus (NMC UGMEB notice of 22 December 2025, confirmed by NTA on 8 January 2026), unit by unit with its NCERT chapters and past-paper question counts: ${ORIGIN}/neet/syllabus. No 2027 syllabus has been published yet.
NEET (UG) 2026 exam pattern, from NTA's Information Bulletin: 180 compulsory MCQs (Physics 45, Chemistry 45, Biology 90), 720 marks, 3 hours, +4/−1/0 marking, pen and paper, 13 languages: ${ORIGIN}/neet/exam-pattern.
NEET (UG) 2026 eligibility: minimum age 17 by 31 December 2026, no upper age limit, Class 12 with Physics, Chemistry, Biology/Biotechnology and English; qualifying percentile 50th (40th for SC/ST/OBC-NCL): ${ORIGIN}/neet/eligibility. Exam day: last entry 1:30 pm, test 2:00-5:00 pm, admit card plus photos and photo ID only: ${ORIGIN}/neet/exam-day.
NEET (UG) 2027 date: not yet notified; NTA's schedule puts the exam on the first Sunday of May 2027 (2 May) with registration in February–March 2027: ${ORIGIN}/neet/exam-date. The 2026 exam (3 May) was followed by an NTA re-examination on 21 June 2026: ${ORIGIN}/neet/2026-re-exam. Application form, admit card, answer key, result and an overview: ${ORIGIN}/neet/application-form, ${ORIGIN}/neet/admit-card, ${ORIGIN}/neet/answer-key, ${ORIGIN}/neet/result, ${ORIGIN}/neet/what-is-neet.

## IISER Aptitude Test (IAT): exam guide and past papers

${PAGE_ANSWERS['/iiser'].definition}

${faqs(PAGE_ANSWERS['/iiser'].faqs)}

${PAGE_ANSWERS['/iiser/pyq'].definition}

${faqs(PAGE_ANSWERS['/iiser/pyq'].faqs)}

The past papers (${ORIGIN}/iiser/pyq) are 2017, 2018, 2019 and 2021 to 2025 as timed online tests: 60 questions, 15 each in Biology, Chemistry, Mathematics and Physics, 3 hours, +4 / -1. Papers from 2023 to 2025 follow IISER's official answer key; older papers were solved twice independently. Every paper is complete; where a question was faulty, its explanation says how the answer was settled. Every question has an explanation by KiwiTeach. The first 10 questions of a paper are open to everyone.

Year pages: ${[2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025].map((y) => `${ORIGIN}/iiser/pyq/${y}`).join(', ')}.
Each year also has one page per subject: ${ORIGIN}/iiser/pyq/<year>/biology, /chemistry, /mathematics and /physics.
IAT exam pattern from the official IAT 2026 brochure (60 MCQs, 15 per subject, 240 marks, 180 minutes, +4 / −1 / 0, computer-based, English and Hindi) with the subject split of every paper: ${ORIGIN}/iiser/exam-pattern. The official IAT 2026 syllabus chapter by chapter, with questions per chapter from our papers: ${ORIGIN}/iiser/syllabus. The IAT 2027 brochure, pattern and syllabus are not out yet; IAT 2027 is on Sunday, 6 June 2027 (iiseradmission.in).

## KiwiScan: OMR scanner app

${KIWISCAN_SEO.definition} Page: ${ORIGIN}/omr-scanner/kiwiscan

${faqs(KIWISCAN_FAQS)}

## KiwiTable: school timetable and substitution app

${KIWITABLE_SEO.definition} Page: ${ORIGIN}/school-timetable/kiwitable

${faqs(KIWITABLE_FAQS)}

## Journal, free tools and mock tests

- Journal (articles for teachers and schools): ${ORIGIN}/blog
- Free classroom tools: ${ORIGIN}/tools
- NEET paper analysis for every year from 2012 to 2026: ${ORIGIN}/neet/pyq/<year>/analysis (for example ${ORIGIN}/neet/pyq/2026/analysis). Built from the official papers: difficulty by subject, the Class 11 and Class 12 split, how many questions point straight to an NCERT section, estimated solving time, the most asked chapters, questions outside today's syllabus, the five hardest questions with explanations, and what changed from the paper before. Difficulty, time to solve and NCERT sections are KiwiTeach's own tags on each question.
- NEET question bank: ${ORIGIN}/neet/questions. NEET past-paper questions one per page, each with the question as set (figures redrawn), the answer, a step-by-step explanation by KiwiTeach, the NCERT chapter and section it comes from, where and when it was asked, and similar questions from the same chapter. Published in batches; questions used in the mock tests never get a page.
- NEET full mock tests: ${ORIGIN}/neet/mock-tests. Five free mocks, each a full NEET paper in the current pattern: 180 real NEET questions from 2012–2026 (45 each in Physics, Chemistry, Botany and Zoology), 3 hours, +4 for a correct answer and −1 for a wrong one, with answers and explanations. Chapters appear in proportion to their share of past questions; chapters removed from the syllabus are left out; no question repeats across the mocks. The first 10 questions are open to everyone; the rest needs a free sign-in.

## Contact

- Email: ${SUPPORT_EMAIL}
- Phone: ${SUPPORT_PHONE} (business and institute enquiries, India business hours)
- Contact page: ${ORIGIN}/contact

## Pages

- ${ORIGIN}/
- ${ORIGIN}/features
- ${ORIGIN}/neet/test-prep
- ${ORIGIN}/neet/pyq
- ${ORIGIN}/iiser
- ${ORIGIN}/iiser/pyq
- ${ORIGIN}/iiser/exam-pattern
- ${ORIGIN}/iiser/syllabus
- ${ORIGIN}/pricing
- ${ORIGIN}/omr-scanner/kiwiscan
- ${ORIGIN}/school-timetable/kiwitable
- ${ORIGIN}/about
- ${ORIGIN}/contact
- ${ORIGIN}/team
- ${ORIGIN}/editorial-guidelines
- ${ORIGIN}/privacy
- ${ORIGIN}/terms
- ${ORIGIN}/sitemap
- ${ORIGIN}/sitemap.xml
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(llmsFullPath, await llmsFullText());
  console.log(`wrote ${path.relative(repo, llmsFullPath)}`);
}
